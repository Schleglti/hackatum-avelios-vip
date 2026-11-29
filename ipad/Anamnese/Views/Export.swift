import SwiftUI

/// Share a history (and its evaluation, if any) as PDF, an Excel sheet, or JSON in the team's anamnesis format.
enum Exporter {
    private static func file(_ s: NoteSession, _ ext: String) -> URL {
        let name = s.patientLabel.replacingOccurrences(of: "[^A-Za-z0-9äöüÄÖÜß ,.-]", with: "", options: .regularExpression)
        return FileManager.default.temporaryDirectory.appending(path: "\(name.isEmpty ? "Anamnese" : name) \(s.created.formatted(.iso8601.year().month().day())).\(ext)")
    }

    /// Questions, Extra, the written-up form, then the evaluation.
    static func text(_ s: NoteSession) -> String {
        var out = ["\(s.patientLabel) · \(s.templates.map(\.title).joined(separator: " + ")) · \(s.created.formatted(date: .abbreviated, time: .shortened))", ""]
        if !s.questions.isEmpty {
            out.append(tr("FRAGEN & ANTWORTEN", "QUESTIONS & ANSWERS"))
            out += s.questions.map { "• \($0.question)\n  \($0.answer.isEmpty ? tr("(nichts notiert)", "(nothing noted)") : $0.answer)" }
            if let e = s.extra, !e.isEmpty { out.append("Extra: \(e)") }
            out.append("")
        }
        for sec in s.sections {
            let filled = sec.fields.filter(s.isFilled)
            guard !filled.isEmpty else { continue }
            out.append(sec.title.uppercased())
            out += filled.map { f in
                let v = f.kind == .medications ? s.medications.map(\.line).joined(separator: "; ")
                    : f.kind == .redFlag ? (s.redFlags[f.id] ?? .notAsked).label : (s.values[f.id] ?? "")
                return "• \(f.label): \(v)"
            }
            out.append("")
        }
        if let e = s.evaluation {
            out.append(tr("AUSWERTUNG", "EVALUATION"))
            if let sc = e.scorecard {
                out.append("\(sc.score)/100" + (sc.critical > 0 ? tr(" · \(sc.critical) kritisch fehlend", " · \(sc.critical) critical missing") : ""))
                out += sc.bars.map { "• \($0.label): \($0.value) %" + (($0.missing ?? []).isEmpty ? "" : tr(" (fehlt: ", " (missing: ") + ($0.missing ?? []).joined(separator: ", ") + ")") }
            } else if let v = e.score { out.append("\(v) %") }
            if let t = e.teaching_point { out.append(t) }
        }
        return out.joined(separator: "\n")
    }

    /// The handwritten page, then the text version, as an A4 PDF.
    @MainActor static func pdf(_ s: NoteSession) -> URL {
        let url = file(s, "pdf")
        let page = ImageRenderer(content: VStack(alignment: .leading, spacing: 0) {
            NotesPage(session: s)
            if s.evaluation != nil {
                Text(text(s).components(separatedBy: tr("AUSWERTUNG", "EVALUATION")).last.map { tr("Auswertung", "Evaluation") + $0 } ?? "")
                    .font(.system(size: 15)).foregroundStyle(.black).padding(40)
            }
        }.frame(width: 595).background(.white))
        page.render { size, draw in
            var box = CGRect(origin: .zero, size: size)
            guard let ctx = CGContext(url as CFURL, mediaBox: &box, nil) else { return }
            ctx.beginPDFPage(nil); draw(ctx); ctx.endPDFPage(); ctx.closePDF()
        }
        return url
    }

    /// A ward-list spreadsheet (CSV, opens in Excel and Numbers): one row per question or field with a status column,
    /// the gap a highlighter would mark as 🟨, then the evaluation as text bars.
    static func sheet(_ s: NoteSession) -> URL {
        let url = file(s, "csv")
        func cell(_ v: String) -> String { "\"" + v.replacingOccurrences(of: "\"", with: "\"\"") + "\"" }
        var rows: [[String]] = [[s.patientLabel, s.templates.map(\.title).joined(separator: " + "), s.created.formatted(date: .abbreviated, time: .shortened), "", ""], [],
                                ["#", tr("Teil", "Part"), tr("Frage / Feld", "Question / field"), tr("Notiert", "Noted"), "Status"]]
        var n = 0
        for (i, q) in s.questions.enumerated() {
            n += 1
            let gap = q.answer.isEmpty && s.questions[(i + 1)...].contains { !$0.answer.isEmpty }
            rows.append(["\(n)", tr("Fragen", "Questions"), q.question, q.answer,
                         gap ? tr("🟨 gefragt, nicht notiert", "🟨 asked, not noted") : q.answer.isEmpty ? "–" : q.answer.hasSuffix("!") ? tr("! wichtig", "! important") : "✓"])
        }
        if let e = s.extra, !e.isEmpty { n += 1; rows.append(["\(n)", tr("Mögliche Diagnosen", "Possible diagnoses"), tr("Einschätzung", "Your take"), e, "✓"]) }
        for sec in s.sections {
            for f in sec.fields where s.isFilled(f) {
                n += 1
                let v = f.kind == .medications ? s.medications.map(\.line).joined(separator: "; ")
                    : f.kind == .redFlag ? (s.redFlags[f.id] ?? .notAsked).label : (s.values[f.id] ?? "")
                rows.append(["\(n)", sec.title, f.label, v, "✓"])
            }
        }
        if let sc = s.evaluation?.scorecard {
            rows += [[], [tr("Auswertung", "Evaluation"), "\(sc.score)/100", sc.critical > 0 ? tr("\(sc.critical) kritisch fehlend", "\(sc.critical) critical missing") : "", "", ""]]
            for b in sc.bars {
                let filled = max(0, min(10, Int((Double(b.value) / 10).rounded())))
                rows.append(["", b.label, String(repeating: "█", count: filled) + String(repeating: "░", count: 10 - filled) + " \(b.value) %",
                             (b.missing ?? []).joined(separator: ", "), (b.critical ?? []).isEmpty ? "" : tr("kritisch: ", "critical: ") + (b.critical ?? []).joined(separator: ", ")])
            }
        }
        // BOM so Excel reads umlauts and symbols as UTF-8.
        try? ("\u{FEFF}" + rows.map { $0.map(cell).joined(separator: ",") }.joined(separator: "\r\n")).write(to: url, atomically: true, encoding: .utf8)
        return url
    }

    /// The team's anamnesis format (docs/anamnesis_format.md), for the website or any other tool.
    static func json(_ s: NoteSession) -> URL {
        let url = file(s, "json")
        let body: [String: Any] = ["session": s.id.uuidString, "case": s.problem == .chestPain ? "miller" : "migraine",
                                   "submitted_at": (s.submitted ?? s.created).formatted(.iso8601),
                                   "fields": APIClient.teamFields(s),
                                   "questions": s.questions.map { ["question": $0.question, "answer": $0.answer] }, "extra": s.extra ?? ""]
        try? JSONSerialization.data(withJSONObject: body, options: [.prettyPrinted, .sortedKeys]).write(to: url)
        return url
    }
}

/// "Share" with a choice of format; the file is made only when a format is picked.
struct ShareMenu: View {
    let session: NoteSession
    var body: some View {
        Menu {
            Button { share(Exporter.pdf(session)) } label: { Label("PDF", systemImage: "doc.richtext") }
            Button { share(Exporter.sheet(session)) } label: { Label("Excel", systemImage: "tablecells") }
            Button { share(Exporter.json(session)) } label: { Label(tr("Unser Format (JSON)", "Our format (JSON)"), systemImage: "curlybraces") }
        } label: {
            Label(tr("Teilen", "Share"), systemImage: "square.and.arrow.up")
        }
        .accessibilityLabel(Text(tr("Teilen als PDF, Excel oder unser Format", "Share as PDF, Excel or our format")))
    }

    /// The system share sheet, anchored to the top right (an iPad needs an anchor for the popover).
    private func share(_ item: Any) {
        // Wait for the menu to finish closing; presenting during its dismissal is silently dropped.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { present(item) }
    }

    private func present(_ item: Any) {
        guard let root = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first?.rootViewController else { return }
        var top = root
        while let p = top.presentedViewController { top = p }
        let vc = UIActivityViewController(activityItems: [item], applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = top.view
        vc.popoverPresentationController?.sourceRect = CGRect(x: top.view.bounds.maxX - 80, y: 60, width: 1, height: 1)
        top.present(vc, animated: true)
    }
}
