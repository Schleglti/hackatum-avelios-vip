import Foundation
import Observation

/// One Anamnese: the notes for one patient, from first question to the Oberarzt's evaluation.
struct NoteSession: Identifiable, Codable, Hashable {
    enum Status: String, Codable { case draft, submitted, evaluated }

    var id = UUID()
    var created = Date()
    var patientLabel: String
    var templateIDs: [String]
    var hiddenSections: Set<String> = []
    var values: [String: String] = [:]
    var medications: [Medication] = []
    var redFlags: [String: RedFlagAnswer] = [:]
    var questions: [AskedQuestion] = []
    /// Free notes after the questions: what you make of it (e.g. "→ Migraine").
    var extra: String?
    var status = Status.draft
    var serverCode: String?
    var submitted: Date?
    var evaluation: Evaluation?
    var isSample: Bool?  // optional so notes saved before this field still decode
    var isDemo: Bool?
    /// Handwriting per field (PencilKit drawing data), kept next to the typed text.
    var drawings: [String: Data]?

    var problem: Leitproblem?

    /// `parts`: the sections to show; nil = the format's standard parts plus the problem's.
    init(patientLabel: String, templateIDs: [String], problem: Leitproblem = .general, parts: Set<String>? = nil) {
        self.patientLabel = patientLabel
        self.templateIDs = templateIDs
        self.problem = problem
        let all = templateIDs.compactMap(Templates.byID).flatMap(\.sections)
        let shown = parts ?? Set(all.filter { !$0.optional }.map(\.id)).union(problem.sections)
        hiddenSections = Set(all.map(\.id)).subtracting(shown)
        questions = QuestionTemplate.questions(for: problem)
    }

    var templates: [Template] { templateIDs.compactMap(Templates.byID) }
    var sections: [TemplateSection] { templates.flatMap(\.sections).filter { !hiddenSections.contains($0.id) } }
    /// Speech and handwriting follow the interface language, not the format.
    var language: String { AppSettings.shared.speechLocale }

    func filled(_ section: TemplateSection) -> Double {
        guard !section.fields.isEmpty else { return 0 }
        let done = section.fields.filter { isFilled($0) }.count
        return Double(done) / Double(section.fields.count)
    }

    func isFilled(_ field: Field) -> Bool {
        switch field.kind {
        case .medications: medications.contains { !$0.wirkstoff.trimmingCharacters(in: .whitespaces).isEmpty }
        case .redFlag: (redFlags[field.id] ?? .notAsked) != .notAsked
        case .packYears: packYears != nil
        case .bodyMap: !markedFigures.isEmpty
        default: !(values[field.id] ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }
    }

    /// The body figures with pen marks on them.
    var markedFigures: [BodyFigure] { BodyFigure.allCases.filter { drawings?[$0.drawingKey] != nil } }

    /// Packungen pro Tag × Raucherjahre, from whichever template's fields are present.
    var packYears: Double? {
        let packs = number(values["packungen"] ?? values["packs"])
        let years = number(values["raucherjahre"] ?? values["years"])
        guard let packs, let years else { return nil }
        return packs * years
    }

    private func number(_ s: String?) -> Double? {
        s.flatMap { Double($0.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces)) }
    }
}

struct Medication: Identifiable, Codable, Hashable {
    var id = UUID()
    var wirkstoff = ""
    var dosis = ""
    var schema = ""        // x-x-x
    var darreichung = ""
    var seit = ""

    var line: String { [wirkstoff, dosis, schema, darreichung, seit.isEmpty ? "" : "seit \(seit)"].filter { !$0.isEmpty }.joined(separator: " ") }
}

enum RedFlagAnswer: String, Codable, CaseIterable {
    case notAsked, absent, present
    var label: String { switch self { case .notAsked: tr("nicht gefragt", "not asked"); case .absent: tr("verneint", "denied"); case .present: tr("vorhanden", "present") } }
}

/// A question the student asked and the patient's answer, recorded by speech and edited.
struct AskedQuestion: Identifiable, Codable, Hashable {
    var id = UUID()
    var question = ""
    var answer = ""
    var asked = Date()
    /// The anamnesis field this question fills (`[[anamnesis]]` in the team's case file), for prewritten questions.
    var field: String?
    /// The form field this answer feeds when the notes are written up afterwards (the "homework").
    var note: String?
}

/// Questions a good student writes down before the interview. Picking the case puts them on the page, typed;
/// the answers are then noted by hand during the conversation.
enum QuestionTemplate {
    /// (question in German and English, team field, form field)
    static func list(for problem: Leitproblem?) -> [(LText, String, String)] {
        switch problem {
        case .headache, .migraine: [
            (LText("Was führt Sie heute zu uns?", "What brings you in today?"), "chief_complaint", "leitsymptom"),
            (LText("Ist vor den Kopfschmerzen etwas passiert?", "Did anything happen before the headache?"), "aura", "ks_aura"),
            (LText("Stören Licht oder Geräusche?", "Does light or noise bother you?"), "accompanying_symptoms", "ks_begleit"),
            (LText("Ist Ihnen übel, mussten Sie erbrechen?", "Any nausea or vomiting?"), "accompanying_symptoms", "ks_begleit"),
            (LText("Nehmen Sie Medikamente?", "Do you take any medication?"), "medication", "ks_akutmedikation"),
            (LText("Rauchen Sie?", "Do you smoke?"), "smoking", "nikotin"),
            (LText("Verhüten Sie, z. B. mit der Pille?", "Do you use contraception, the pill?"), "contraception", "verhuetung"),
        ]
        default: []
        }
    }

    static func questions(for problem: Leitproblem?) -> [AskedQuestion] {
        list(for: problem).map { AskedQuestion(question: $0.0.value, field: $0.1, note: $0.2) }
    }

    /// Prewritten questions follow the app language; questions the student wrote or changed stay as they are.
    static func relocalize(_ s: inout NoteSession) {
        let all = Leitproblem.allCases.flatMap(list(for:)).map(\.0)
        for i in s.questions.indices where s.questions[i].note != nil {
            if let t = all.first(where: { $0.values.values.contains(s.questions[i].question) }), t.value != s.questions[i].question {
                s.questions[i].question = t.value
            }
        }
    }
}

/// What came back from the web application (`GET /api/sessions/<code>/result`).
/// Computed by the web application (review.py `scorecard`): five bars, what was left out, what each answer means.
struct Scorecard: Codable, Hashable {
    struct Bar: Codable, Hashable { var id: String; var label: String; var value: Int; var missing: [String]?; var critical: [String]? }
    struct Finding: Codable, Hashable { var topic: String; var meaning: String; var written: Bool }
    struct Answer: Codable, Hashable { var question: String; var answer: String; var findings: [Finding] }
    struct RedFlag: Codable, Hashable { var ask: String; var why: String; var cite: String }
    var score: Int
    var critical: Int
    var bars: [Bar]
    var answers: [Answer]
    var red_flags_open: [RedFlag]
}

struct Evaluation: Codable, Hashable {
    struct FollowUp: Codable, Hashable { var question: String; var why: String?; var source: String? }
    struct PlanGap: Codable, Hashable { var ask: String; var cite: String? }
    struct Diagnosis: Codable, Hashable { var expected: String?; var named: Bool?; var comment: String? }
    var score: Int?
    var verdict: String?
    var diagnosis: Diagnosis?
    var follow_up: [FollowUp]?
    var plan_gaps: [PlanGap]?
    var teaching_point: String?
    var presentationScore: Int?
    var scorecard: Scorecard?
    var presentationFeedback: String?
    var received: Date?  // set on fetch; the server does not send it
}

// MARK: - Store

@Observable
final class Store {
    var sessions: [NoteSession] = [] { didSet { save() } }
    var serverURL = UserDefaults.standard.string(forKey: "serverURL") ?? "http://192.168.0.10:8800" {
        didSet { UserDefaults.standard.set(serverURL, forKey: "serverURL") }
    }
    var examiner = UserDefaults.standard.string(forKey: "examiner") ?? "" {
        didSet { UserDefaults.standard.set(examiner, forKey: "examiner") }
    }
    /// The Mac runs live (real conversation, real notes, evaluation from them) instead of the prepared demo; from the check-in.
    var live = false
    /// The practice session on the website this iPad has joined (4 digits); sent with every check-in and Submit.
    var sessionCode = UserDefaults.standard.string(forKey: "sessionCode") ?? "" {
        didSet { UserDefaults.standard.set(sessionCode, forKey: "sessionCode") }
    }

    /// ami://join?server=…&code=… from the website's QR code: remember both, the website then shows "joined".
    func join(_ url: URL) {
        guard url.scheme == "ami", let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else { return }
        if let server = items.first(where: { $0.name == "server" })?.value, server.hasPrefix("http") { serverURL = server }
        if let code = items.first(where: { $0.name == "code" })?.value, code.count == 4, code.allSatisfy(\.isNumber) { sessionCode = code }
    }

    private let file = URL.documentsDirectory.appending(path: "sessions.json")

    init() {
        if let data = try? Data(contentsOf: file), let saved = try? JSONDecoder().decode([NoteSession].self, from: data) {
            sessions = saved
        }
        // First launch: show example evaluations until real ones arrive.
        if !UserDefaults.standard.bool(forKey: "seededSamples") {
            UserDefaults.standard.set(true, forKey: "seededSamples")
            sessions += Samples.make()
        }
    }

    var hasSamples: Bool { sessions.contains { $0.isSample == true } }
    func setSamples(_ on: Bool) {
        sessions.removeAll { $0.isSample == true }
        if on { sessions += Samples.make() }
    }

    var drafts: [NoteSession] { sessions.filter { $0.status == .draft }.sorted { $0.created > $1.created } }
    var submitted: [NoteSession] { sessions.filter { $0.status != .draft }.sorted { ($0.submitted ?? $0.created) > ($1.submitted ?? $1.created) } }

    func binding(for id: NoteSession.ID) -> NoteSession? { sessions.first { $0.id == id } }

    func update(_ s: NoteSession) {
        if let i = sessions.firstIndex(where: { $0.id == s.id }) { sessions[i] = s }
    }

    func delete(_ id: NoteSession.ID) { sessions.removeAll { $0.id == id } }

    private func save() {
        // Notes are the user's work: write atomically so a crash never leaves a half file.
        try? JSONEncoder().encode(sessions).write(to: file, options: [.atomic, .completeFileProtection])
    }
}
