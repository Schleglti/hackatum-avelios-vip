import SwiftUI

/// Share a history (and its evaluation, if any) as PDF, plain text or JSON in the team's anamnesis format.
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
            Button { share(Exporter.text(session)) } label: { Label(tr("Text", "Text"), systemImage: "text.alignleft") }
            Button { share(Exporter.json(session)) } label: { Label("JSON", systemImage: "curlybraces") }
        } label: {
            Label(tr("Teilen", "Share"), systemImage: "square.and.arrow.up")
        }
        .accessibilityLabel(Text(tr("Teilen als PDF, Text oder JSON", "Share as PDF, text or JSON")))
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
