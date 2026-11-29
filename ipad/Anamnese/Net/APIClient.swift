import Foundation
import SwiftUI

/// Talks to the web application (this repo's `server.py`). The connection details are worked out
/// later; for now: send the notes to a session code, and fetch the evaluation.
struct APIClient {
    var base: URL

    enum Failure: LocalizedError {
        case badAddress, server(String)
        var errorDescription: String? {
            switch self {
            case .badAddress: "Die Server-Adresse ist ungültig."
            case .server(let m): m
            }
        }
    }

    init(_ address: String) throws {
        guard let url = URL(string: address.trimmingCharacters(in: .whitespaces)), url.scheme != nil else { throw Failure.badAddress }
        base = url
    }

    /// The notes in the server's section format, plus the asked questions as a conversation.
    static func payload(_ s: NoteSession) -> (form: [String: String], transcript: [[String: String]]) {
        var form: [String: [String]] = [:]
        for section in s.sections {
            for field in section.fields where s.isFilled(field) {
                let key = field.serverKey ?? section.serverKey
                let value: String = switch field.kind {
                case .medications: s.medications.filter { !$0.wirkstoff.isEmpty }.map(\.line).joined(separator: "; ")
                case .redFlag: (s.redFlags[field.id] ?? .notAsked).label
                case .packYears: String(format: "%.1f", s.packYears ?? 0)
                case .bodyMap: tr("eingezeichnet auf: ", "marked on: ") + s.markedFigures.map(\.label).joined(separator: ", ")
                case .number(let unit): "\(s.values[field.id] ?? "") \(unit)"
                default: s.values[field.id] ?? ""
                }
                form[key, default: []].append("\(field.label): \(value)")
            }
        }
        let transcript = s.questions.flatMap { q in
            [["role": "student", "text": q.question], ["role": "patient", "text": q.answer]].filter { !($0["text"] ?? "").isEmpty }
        }
        return (form.mapValues { $0.joined(separator: "\n") }, transcript)
    }

    /// A new session on the web application for a case; returns its 4-digit code.
    func createSession(caseID: String) async throws -> String {
        struct Body: Encodable { var case_id: String }
        struct Code: Decodable { var code: String }
        return try JSONDecoder().decode(Code.self, from: try await post("api/sessions", Body(case_id: caseID))).code
    }

    /// The web application's page for a session.
    func page(code: String) -> URL { base.appending(queryItems: [URLQueryItem(name: "code", value: code)]) }

    func submit(_ s: NoteSession, code: String) async throws {
        let (form, transcript) = Self.payload(s)
        struct Conversation: Encodable { var transcript: [[String: String]]; var revealed: [String] = [] }
        if !transcript.isEmpty { try await post("api/sessions/\(code)/transcript", Conversation(transcript: transcript)) }
        try await post("api/sessions/\(code)/form", form)
    }

    func result(code: String) async throws -> Evaluation? {
        let (data, response) = try await URLSession.shared.data(from: base.appending(path: "api/sessions/\(code)/result"))
        try check(response, data)
        struct Result: Decodable {
            struct Final: Decodable { var score: Int?; var spoken: String? }
            var review: Evaluation?
            var final: Final?
        }
        let r = try JSONDecoder().decode(Result.self, from: data)
        guard var e = r.review else { return nil }
        e.presentationScore = r.final?.score
        e.presentationFeedback = r.final?.spoken
        e.received = .now
        return e
    }

    @discardableResult
    private func post(_ path: String, _ body: some Encodable) async throws -> Data {
        var req = URLRequest(url: base.appending(path: path))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONEncoder().encode(AnyEncodable(body))
        req.timeoutInterval = 15
        let (data, response) = try await URLSession.shared.data(for: req)
        try check(response, data)
        return data
    }

    private func check(_ response: URLResponse, _ data: Data) throws {
        guard let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) else { return }
        let message = (try? JSONDecoder().decode([String: String].self, from: data))?["error"] ?? "Fehler \(http.statusCode)"
        throw Failure.server(message)
    }
}

private struct AnyEncodable: Encodable {
    let value: any Encodable
    init(_ value: any Encodable) { self.value = value }
    func encode(to encoder: Encoder) throws { try value.encode(to: encoder) }
}

// MARK: - Team stage server (hackatum-avelios-vip: scripts/stage_server.py, docs/anamnesis_format.md)

extension APIClient {
    /// The notes as the team's anamnesis fields (empty = not documented), keyed like `[[anamnesis]]` in cases/migraine.toml.
    static func teamFields(_ s: NoteSession) -> [String: String] {
        let v = s.values
        func join(_ parts: [String?], _ sep: String = "; ") -> String {
            parts.compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }.joined(separator: sep)
        }
        let meds = s.medications.filter { !$0.wirkstoff.isEmpty }.map(\.line)
        let flags = s.sections.flatMap(\.fields).filter { $0.kind == .redFlag && (s.redFlags[$0.id] ?? .notAsked) != .notAsked }
            .map { "\($0.label): \((s.redFlags[$0.id] ?? .notAsked).label)" }
        let pain = (v["beschwerden"] ?? "").range(of: #"\d+\s*/\s*10"#, options: .regularExpression).map { String((v["beschwerden"] ?? "")[$0]) }
        var out: [String: String] = [
            "chief_complaint": join([v["leitsymptom"]]),
            "pain_side": join([v["ks_lokalisation"]]),
            "aura": join([v["ks_aura"]]),
            "pain_score": join([pain]),
            "accompanying_symptoms": join([v["ks_begleit"]]),
            "migraine_history": join([v["vorerkrankungen"], v["ks_dauer"], v["ks_tage"].map { "\($0) days/month" }]),
            "medication": join(meds + [v["ks_akutmedikation"]]),
            "contraception": join([v["verhuetung"]]),
            "allergies": join([v["allergien"]]),
            "smoking": join([v["nikotin"]]),
            "alcohol_work_living": join([v["alkohol"], v["taetigkeit"], v["familiaer"]]),
            "family_history": join([v["familienanamnese"]]),
            "red_flags": join(flags),
            "ice": "",
            "assessment": join([v["verdacht"], v["dd"], v["prozedere"]]),
        ]
        for q in s.questions where !q.answer.isEmpty { if let f = q.field { out[f] = join([out[f], q.answer]) } }
        out["assessment"] = join([s.extra, out["assessment"]])
        return out
    }

    /// Sends the notes and a picture of the page to the stage server; the website on the Mac shows "Received" and the evaluation.
    /// "AMI is open": the website waits for this before the interview starts.
    /// The reply says how the Mac runs: true = live (stage_server.py --live), the headache note starts empty.
    func checkIn(code: String) async throws -> Bool {
        struct Body: Encodable { var device: String; var code: String }
        struct Reply: Decodable { var mode: String? }
        let data = try await post("api/ipad", Body(device: await UIDevice.current.name, code: code))
        return (try? JSONDecoder().decode(Reply.self, from: data))?.mode == "live"
    }

    /// Live: the student's spoken question to Emma, answered by the website's /api/offscript (text and her voice as mp3).
    func askPatient(_ utterance: String, history: [[String: String]]) async throws -> (text: String, audio: String?) {
        struct Body: Encodable { var utterance: String; var history: [[String: String]] }
        struct Reply: Decodable { var text: String?; var audio_base64: String?; var fallback: String? }
        let r = try JSONDecoder().decode(Reply.self, from: try await post("api/offscript", Body(utterance: utterance, history: history)))
        guard let text = r.text, !text.isEmpty else { throw Failure.server(r.fallback ?? "Emma did not answer") }
        return (text, r.audio_base64)
    }

    /// Presentation remote: "next" / "back" moves the pitch slides on the Mac (stage_server /api/present).
    /// Returns whether the deck is at the conversation (then Next means: send the notes).
    @discardableResult func presentation(_ cmd: String) async throws -> Bool {
        struct Reply: Decodable { var talk: Bool? }
        let data = try await post("api/present", ["cmd": cmd])
        return (try? JSONDecoder().decode(Reply.self, from: data))?.talk ?? false
    }

    /// Live: starting the notes starts the conversation with the patient on the website.
    func startConversation(code: String) async throws {
        try await post("api/start", ["code": code])
    }

    /// The app's screen at the moment of Submit (the filled question page); the website scans this picture.
    @MainActor static var screen: Data?
    @MainActor static func captureScreen() {
        guard let w = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: \.isKeyWindow) else { screen = nil; return }
        screen = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in w.drawHierarchy(in: w.bounds, afterScreenUpdates: false) }.pngData()
    }

    @MainActor func sendToStage(_ s: NoteSession, code: String = "") async throws {
        // `asked`: the parts a question was written for, so the evaluation can tell "asked, not written down" from "never asked"
        struct Body: Encodable { var session, `case`, submitted_at: String; var fields: [String: String]; var asked: [String]; var code: String; var image: String? }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withFullDate, .withTime, .withColonSeparatorInTime, .withDashSeparatorInDate]
        let png = Self.screen ?? NotesPage.png(s)   // the app's screen if captured at Submit, else the drawn notes page
        Self.screen = nil
        let body = Body(session: iso.string(from: s.created).replacingOccurrences(of: ":", with: "-"),
                        case: s.problem == .chestPain ? "miller" : "migraine",
                        submitted_at: iso.string(from: .now), fields: Self.teamFields(s),
                        asked: Array(Set(s.questions.compactMap(\.field))).sorted(), code: code,
                        image: png.map { "data:image/png;base64," + $0.base64EncodedString() })
        try await post("api/anamnesis", body)
    }
}

/// The handwritten page the website shows on the left: every filled part in the doctor's handwriting.
struct NotesPage: View {
    let session: NoteSession

    @MainActor static func png(_ s: NoteSession) -> Data? {
        // a portrait sheet (A4 proportions), the page grows only when the notes are longer
        let r = ImageRenderer(content: NotesPage(session: s).frame(width: 900).frame(minHeight: 1270, alignment: .top).background(Color.white))
        r.scale = 2
        return r.uiImage?.pngData()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text(session.patientLabel).font(.system(size: 30, weight: .bold, design: .serif))
            ForEach(session.questions) { q in
                VStack(alignment: .leading, spacing: 2) {
                    Text(q.question).font(.system(size: 15, weight: .medium)).foregroundStyle(.gray)
                    if !q.answer.isEmpty {
                        if Demo.ink[q.answer] != nil { Ink(text: q.answer, scale: 0.5) } else {
                            Text(q.answer).font(.system(size: 20)).underline(q.answer.hasSuffix("!"))
                                .padding(.horizontal, 6).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
            }
            if let extra = session.extra, !extra.isEmpty {
                Ink(text: extra, font: .system(size: 22, weight: .medium), scale: 0.5).padding(.horizontal, 6).padding(.top, 8)
            }
            // only what was written by hand: the typed write-up (patient details, parts) goes to the website as fields
        }
        .foregroundStyle(.black)
        .padding(40)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white)
    }
}
