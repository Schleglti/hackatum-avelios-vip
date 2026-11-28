import SwiftUI

/// Send the notes to the web application under the session code shown on the laptop.
struct SubmitSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Binding var session: NoteSession
    @State private var code = ""
    @State private var sending = false
    @State private var message: String?
    @State private var sent = false

    var body: some View {
        NavigationStack {
            Form {
                Section(tr("Sitzungscode vom Laptop", "Session code from the laptop")) {
                    TextField("0000", text: $code).keyboardType(.numberPad).font(.largeTitle.monospacedDigit().weight(.bold))
                }
                Section {
                    LabeledContent(tr("Web-Anwendung", "Web app"), value: store.serverURL)
                    LabeledContent(tr("Ausgefüllt", "Filled in"),
                                   value: tr("\(filledCount) Felder, \(session.questions.count) Fragen", "\(filledCount) fields, \(session.questions.count) questions"))
                } footer: { Text(tr("Adresse ändern unter Einstellungen.", "Change the address in Settings.")) }
                if let message { Section { Text(message).foregroundStyle(sent ? Theme.done : Theme.redFlag) } }
            }
            .navigationTitle(tr("Absenden", "Submit"))
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(sent ? tr("Fertig", "Done") : tr("Abbrechen", "Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button { Task { await send() } } label: { sending ? AnyView(ProgressView()) : AnyView(Text(tr("Senden", "Send")).bold()) }
                        .disabled(code.count != 4 || sending)
                }
            }
            .onAppear { code = session.serverCode ?? "" }
        }
    }

    private var filledCount: Int { session.sections.flatMap(\.fields).filter(session.isFilled).count }

    private func send() async {
        sending = true
        defer { sending = false }
        do {
            try await APIClient(store.serverURL).submit(session, code: code)
            session.serverCode = code
            session.submitted = .now
            session.status = .submitted
            sent = true
            message = tr("Gesendet. Stell den Patienten jetzt dem Oberarzt am Laptop vor.", "Sent. Now present the patient to the senior at the laptop.")
        } catch {
            sent = false
            message = tr("Nicht gesendet: \(error.localizedDescription) Deine Notizen bleiben gespeichert.",
                         "Not sent: \(error.localizedDescription) Your notes stay saved.")
        }
    }
}

/// Earlier evaluations as a log, like iDrive's drives: search, a date chip (day, month, year or range),
/// a score chip and a sort chip on one line that wraps, then the entries grouped by day. Tap one to read it.
struct EvaluationsView: View {
    @Environment(Store.self) private var store
    @State private var selected: NoteSession.ID?
    @State private var loading = false
    @State private var error: String?
    @State private var query = ""
    @State private var period: DatePeriod?
    @State private var pickingDate = false
    @State private var scores: ClosedRange<Int> = 0...100
    @State private var pickingScore = false
    @State private var sort = Sort.newest

    enum Sort: CaseIterable { case newest, oldest, best, worst
        var label: String { switch self { case .newest: tr("Neueste", "Newest"); case .oldest: tr("Älteste", "Oldest"); case .best: tr("Beste", "Best"); case .worst: tr("Schwächste", "Weakest") } }
    }

    private func when(_ s: NoteSession) -> Date { s.submitted ?? s.created }

    /// Submitted histories after search, date, score and sort.
    private var shown: [NoteSession] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        let list = store.submitted.filter { s in
            if let period, !period.contains(when(s)) { return false }
            if scores != 0...100 {
                guard let v = s.evaluation?.score, scores.contains(v) else { return false }
            }
            guard !q.isEmpty else { return true }
            let e = s.evaluation
            let hay = ([s.patientLabel, e?.verdict, e?.diagnosis?.expected, e?.diagnosis?.comment, e?.teaching_point, e?.presentationFeedback]
                       + (e?.follow_up ?? []).map(\.question)).compactMap { $0 }.joined(separator: " ").lowercased()
            return hay.contains(q)
        }
        switch sort {
        case .newest: return list.sorted { when($0) > when($1) }
        case .oldest: return list.sorted { when($0) < when($1) }
        case .best: return list.sorted { ($0.evaluation?.score ?? -1) > ($1.evaluation?.score ?? -1) }
        case .worst: return list.sorted { ($0.evaluation?.score ?? 999) < ($1.evaluation?.score ?? 999) }
        }
    }

    /// Grouped by day when sorted by date; one group otherwise (score order across days).
    private var groups: [(String, [NoteSession])] {
        guard sort == .newest || sort == .oldest else { return [(sort.label, shown)] }
        var out: [(String, [NoteSession])] = []
        for s in shown {
            let title = dayTitle(when(s))
            if let i = out.firstIndex(where: { $0.0 == title }) { out[i].1.append(s) } else { out.append((title, [s])) }
        }
        return out
    }

    private func dayTitle(_ d: Date) -> String {
        let cal = Calendar.current
        if cal.isDateInToday(d) { return tr("Heute", "Today") }
        if cal.isDateInYesterday(d) { return tr("Gestern", "Yesterday") }
        return d.formatted(.dateTime.weekday(.wide).day().month(.wide).year())
    }

    var body: some View {
        if let id = selected, let s = store.binding(for: id) {
            ScrollView {
                VStack(alignment: .leading, spacing: Theme.spacing) {
                    Button { selected = nil } label: {
                        Label(tr("Alle Auswertungen", "All evaluations"), systemImage: "chevron.backward")
                            .font(.subheadline.weight(.semibold)).frame(minHeight: Theme.minTapTarget).padding(.horizontal, 8)
                    }
                    .buttonStyle(.glass)
                    detail(s)
                }
                .padding(.vertical, 8)
            }
        } else {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    PageTitle(title: tr("Auswertungen", "Evaluations"))
                    filters
                    if store.submitted.isEmpty {
                        ContentUnavailableView(tr("Noch nichts abgesendet", "Nothing submitted yet"), systemImage: "chart.bar.doc.horizontal",
                                               description: Text(tr("Abgesendete Anamnesen erscheinen hier mit dem Feedback des Oberarztes. Beispiele gibt es unter Einstellungen.",
                                                                    "Submitted histories appear here with the senior's feedback. Examples are in Settings.")))
                    } else if shown.isEmpty {
                        Text(tr("Keine Auswertung passt zu Suche und Filter.", "No evaluation matches the search and filters.")).foregroundStyle(.secondary).padding(.top, 20)
                    }
                    ForEach(groups, id: \.0) { title, items in
                        Text(title).font(.display(.title3)).foregroundStyle(Theme.ink).padding(.top, 6)
                        VStack(spacing: 0) {
                            ForEach(items) { s in
                                SwipeToRemove(enabled: true, onRemove: { remove(s) }) { row(s) }
                                    .contextMenu {
                                        Button(tr("Auswertung löschen", "Delete evaluation"), systemImage: "trash", role: .destructive) { remove(s) }
                                    }
                                if s.id != items.last?.id { Rectangle().fill(Theme.hairline).frame(height: 1).padding(.leading, 64) }
                            }
                        }
                        .background(Theme.card, in: .rect(cornerRadius: Theme.cornerRadius))
                        .overlay(RoundedRectangle(cornerRadius: Theme.cornerRadius).strokeBorder(Theme.hairline, lineWidth: 1))
                    }
                }
                .padding(.vertical, 8)
            }
            .sheet(isPresented: $pickingDate) { DatePeriodPicker(period: $period) }
            .sheet(isPresented: $pickingScore) { ScoreRangePicker(range: $scores) }
        }
    }

    private var filters: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField(tr("Suchen: Patient, Diagnose, Frage …", "Search: patient, diagnosis, question …"), text: $query)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                if !query.isEmpty {
                    Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) }
                        .buttonStyle(.plain).accessibilityLabel(Text(tr("Suche leeren", "Clear search")))
                }
            }
            .fieldStyle()
            // Three chips; they wrap instead of scrolling sideways.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { dateChip; bandChip; sortChip; Spacer(minLength: 0) }
                VStack(alignment: .leading, spacing: 8) { HStack(spacing: 8) { dateChip; bandChip }; sortChip }
            }
            let scores = shown.compactMap { $0.evaluation?.score }
            Text(tr("\(shown.count) von \(store.submitted.count) Auswertungen", "\(shown.count) of \(store.submitted.count) evaluations")
                 + (scores.isEmpty ? "" : tr(" · Ø \(scores.reduce(0, +) / scores.count) %", " · avg \(scores.reduce(0, +) / scores.count) %")))
                .font(.caption).foregroundStyle(.secondary)
        }
    }

    private var dateChip: some View {
        Button { pickingDate = true } label: { chipLabel(period?.label ?? tr("Jedes Datum", "Any date"), "calendar", on: period != nil) }
            .buttonStyle(.plain)
    }

    private var bandChip: some View {
        Button { pickingScore = true } label: {
            chipLabel(scores == 0...100 ? tr("Jede Bewertung", "Any score")
                      : scores.lowerBound == scores.upperBound ? "\(scores.lowerBound) %" : "\(scores.lowerBound)–\(scores.upperBound) %",
                      "percent", on: scores != 0...100)
        }
        .buttonStyle(.plain)
    }

    private var sortChip: some View {
        Menu {
            Picker(tr("Sortieren", "Sort"), selection: $sort) { ForEach(Sort.allCases, id: \.self) { Text($0.label).tag($0) } }
        } label: { chipLabel(sort.label, "arrow.up.arrow.down", on: false) }
    }

    private func chipLabel(_ text: String, _ symbol: String, on: Bool) -> some View {
        HStack(spacing: 6) {
            Image(systemName: symbol)
            Text(text).lineLimit(1)
            Image(systemName: "chevron.down").font(.caption2.weight(.bold))
        }
        .font(.subheadline.weight(on ? .semibold : .regular))
        .foregroundStyle(on ? .white : Theme.ink)
        .padding(.horizontal, 14).frame(minHeight: 40)
        .background(on ? Theme.med : Theme.field, in: .capsule)
        .overlay(Capsule().strokeBorder(on ? .clear : Theme.hairline, lineWidth: 1))
        .fixedSize()
    }

    private func row(_ s: NoteSession) -> some View {
        Button { selected = s.id } label: {
            HStack(spacing: 14) {
                IconBadge(symbol: "person.text.rectangle", size: 36)
                VStack(alignment: .leading, spacing: 3) {
                    Text(s.patientLabel).font(.body.weight(.semibold)).foregroundStyle(Theme.ink).lineLimit(1)
                    HStack(spacing: 6) {
                        Text(when(s).formatted(.dateTime.hour().minute())).font(.caption).foregroundStyle(.secondary)
                        if let v = s.evaluation?.verdict { Text("· \(v)").font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                        if s.isSample == true { Tag(text: tr("Beispiel", "Example")) }
                    }
                }
                Spacer(minLength: 8)
                if let p = s.evaluation?.presentationScore {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text("\(p) %").font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(.secondary)
                        Text(tr("Vorstellung", "Presentation")).font(.caption2).foregroundStyle(.tertiary)
                    }
                }
                if let score = s.evaluation?.score {
                    Text("\(score) %").font(.display(.title3)).foregroundStyle(scoreColor(score)).frame(minWidth: 64, alignment: .trailing)
                } else {
                    Text(tr("offen", "pending")).font(.caption).foregroundStyle(.secondary)
                }
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
            }
            .padding(.horizontal, 16).padding(.vertical, 12)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }

    /// Sign-off = ✓, redo = ↺, with corrections = !.
    private func verdictMark(_ v: String?) -> String {
        guard let v = v?.lowercased() else { return "–" }
        if v.contains("redo") || v.contains("neu") { return "↺" }
        if v.contains("korrektur") || v.contains("correction") { return "!" }
        return "✓"
    }
    private func verdictSymbol(_ v: String?) -> String {
        switch verdictMark(v) { case "↺": "arrow.counterclockwise"; case "!": "exclamationmark.bubble"; default: "checkmark.seal" }
    }

    /// Removes the submitted history together with its evaluation.
    private func remove(_ s: NoteSession) { withAnimation(.smooth) { store.delete(s.id) } }

    private func scoreColor(_ v: Int) -> Color { v >= 75 ? Theme.done : v >= 55 ? Theme.partial : Theme.redFlag }

    @ViewBuilder private func detail(_ s: NoteSession) -> some View {
        VStack(alignment: .leading, spacing: Theme.spacing) {
            HStack(alignment: .firstTextBaseline) {
                PageTitle(title: s.patientLabel, subtitle: s.templates.map(\.title).joined(separator: " + "))
                Spacer()
                ShareMenu(session: s).buttonStyle(.glass)
                if s.isSample != true {
                    Button { Task { await fetch(s) } } label: {
                        Label(loading ? tr("Lädt …", "Loading …") : tr("Auswertung abrufen", "Fetch evaluation"), systemImage: "arrow.down.circle")
                            .frame(minHeight: Theme.minTapTarget).padding(.horizontal, 6)
                    }
                    .buttonStyle(.glass)
                    .disabled(loading || s.serverCode == nil)
                }
            }
            if let error { Text(error).foregroundStyle(Theme.redFlag) }
            if let e = s.evaluation {
                if let sc = e.scorecard { ScorecardView(card: sc) }
                HStack(spacing: 12) {
                    StatTile(symbol: "doc.text", value: e.score.map { "\($0) %" } ?? "–", label: tr("Notizen", "Notes"))
                    StatTile(symbol: "person.wave.2", value: e.presentationScore.map { "\($0) %" } ?? "–", label: tr("Vorstellung", "Presentation"))
                    StatTile(symbol: verdictSymbol(e.verdict), value: verdictMark(e.verdict), label: e.verdict ?? tr("Urteil", "Verdict"))
                }
                if let d = e.diagnosis {
                    VStack(alignment: .leading, spacing: 6) {
                        Label((d.named == true ? tr("Verdachtsdiagnose passt", "Working diagnosis fits") : tr("Verdachtsdiagnose prüfen", "Check the working diagnosis")) + (d.expected.map { ": \($0)" } ?? ""),
                              systemImage: d.named == true ? "checkmark.seal.fill" : "exclamationmark.triangle.fill")
                            .font(.headline).foregroundStyle(d.named == true ? Theme.done : Theme.partial)
                        if let c = d.comment, !c.isEmpty { Text(c).foregroundStyle(Theme.ink) }
                    }
                    .cardStyle()
                }
                if let f = e.presentationFeedback {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(tr("Der Oberarzt zu deiner Vorstellung", "The senior on your presentation")).font(.display(.title3)).foregroundStyle(Theme.ink)
                        Text("„\(f)“").foregroundStyle(Theme.ink)
                    }
                    .cardStyle()
                }
                if let fu = e.follow_up, !fu.isEmpty {
                    Text(tr("Diese Fragen haben gefehlt", "Questions you missed")).font(.display(.title3)).foregroundStyle(Theme.ink).padding(.top, 4)
                    ForEach(fu, id: \.self) { q in
                        HStack(alignment: .top, spacing: 12) {
                            IconBadge(symbol: "questionmark.bubble", size: 32)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(q.question).font(.body.weight(.semibold)).foregroundStyle(Theme.ink)
                                if let w = q.why { Text(w).font(.subheadline).foregroundStyle(.secondary) }
                                if let src = q.source { Text(tr("Quelle: ", "Source: ") + src).font(.caption).foregroundStyle(.tertiary) }
                            }
                        }
                        .cardStyle()
                    }
                }
                if let gaps = e.plan_gaps, !gaps.isEmpty {
                    Text(tr("Fehlt im Prozedere", "Missing from the plan")).font(.display(.title3)).foregroundStyle(Theme.ink).padding(.top, 4)
                    ForEach(gaps, id: \.self) { g in
                        HStack(alignment: .top, spacing: 12) {
                            IconBadge(symbol: "list.bullet.clipboard", size: 32)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(g.ask.replacingOccurrences(of: "(Plan) ", with: "")).font(.body.weight(.semibold)).foregroundStyle(Theme.ink)
                                if let c = g.cite { Text(tr("Quelle: ", "Source: ") + c).font(.caption).foregroundStyle(.tertiary) }
                            }
                        }
                        .cardStyle()
                    }
                }
                if let t = e.teaching_point {
                    HStack(alignment: .top, spacing: 12) {
                        IconBadge(symbol: "lightbulb.fill", size: 32)
                        Text(t).font(.body.weight(.medium)).foregroundStyle(Theme.ink)
                    }
                    .cardStyle()
                }
            } else {
                Text(s.serverCode == nil ? tr("Ohne Sitzungscode abgesendet.", "Submitted without a session code.")
                                         : tr("Sitzung \(s.serverCode ?? ""): Auswertung noch nicht abgerufen.", "Session \(s.serverCode ?? ""): evaluation not fetched yet."))
                    .foregroundStyle(.secondary)
            }
        }
    }

    private func fetch(_ s: NoteSession) async {
        guard let code = s.serverCode else { return }
        loading = true
        defer { loading = false }
        do {
            guard let e = try await APIClient(store.serverURL).result(code: code) else { error = tr("Noch keine Auswertung.", "No evaluation yet."); return }
            var updated = s
            updated.evaluation = e
            updated.status = .evaluated
            store.update(updated)
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

/// A day, a month, a year or a range: the same small sheet as iDrive's drives.
enum DatePeriod: Equatable {
    case day(Date), month(Date), year(Int), range(from: Date, to: Date)

    func contains(_ d: Date) -> Bool {
        let cal = Calendar.current
        switch self {
        case .day(let day): return cal.isDate(d, inSameDayAs: day)
        case .month(let m): return cal.isDate(d, equalTo: m, toGranularity: .month)
        case .year(let y): return cal.component(.year, from: d) == y
        case let .range(from, to): return d >= cal.startOfDay(for: from) && d < cal.date(byAdding: .day, value: 1, to: cal.startOfDay(for: to))!
        }
    }

    var label: String {
        switch self {
        case .day(let day): day.formatted(.dateTime.day().month(.abbreviated))
        case .month(let m): m.formatted(.dateTime.month(.abbreviated).year())
        case .year(let y): String(y)
        case let .range(from, to): "\(from.formatted(.dateTime.day().month(.abbreviated)))–\(to.formatted(.dateTime.day().month(.abbreviated)))"
        }
    }
}

struct DatePeriodPicker: View {
    @Binding var period: DatePeriod?
    @Environment(\.dismiss) private var dismiss
    enum Kind: CaseIterable { case day, month, year, range }
    @State private var kind = Kind.day
    @State private var date = Date.now
    @State private var end = Date.now
    @State private var month = Calendar.current.component(.month, from: .now)
    @State private var year = Calendar.current.component(.year, from: .now)
    private let calendar = Calendar.current
    private var years: [Int] { let y = calendar.component(.year, from: .now); return Array((y - 9...y).reversed()) }

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker(tr("Anzeigen", "Show"), selection: $kind.animation(.snappy)) {
                    Text(tr("Tag", "Day")).tag(Kind.day)
                    Text(tr("Monat", "Month")).tag(Kind.month)
                    Text(tr("Jahr", "Year")).tag(Kind.year)
                    Text(tr("Zeitraum", "Range")).tag(Kind.range)
                }
                .pickerStyle(.segmented)
                switch kind {
                case .day:
                    DatePicker(tr("Tag", "Day"), selection: $date, in: ...Date.now, displayedComponents: .date).datePickerStyle(.graphical)
                case .month:
                    HStack(spacing: 0) {
                        Picker(tr("Monat", "Month"), selection: $month) {
                            ForEach(1...12, id: \.self) { Text(calendar.standaloneMonthSymbols[$0 - 1]).tag($0) }
                        }
                        Picker(tr("Jahr", "Year"), selection: $year) { ForEach(years, id: \.self) { Text(verbatim: String($0)).tag($0) } }
                            .frame(width: 110)
                    }
                    .pickerStyle(.wheel).frame(height: 160)
                case .year:
                    Picker(tr("Jahr", "Year"), selection: $year) { ForEach(years, id: \.self) { Text(verbatim: String($0)).tag($0) } }
                        .pickerStyle(.wheel).frame(height: 160)
                case .range:
                    DatePicker(tr("Von", "From"), selection: $date, in: ...Date.now, displayedComponents: .date)
                    DatePicker(tr("Bis", "To"), selection: $end, in: date...Date.now, displayedComponents: .date)
                }
                Spacer(minLength: 0)
            }
            .padding()
            .navigationTitle(tr("Datum", "Dates"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(tr("Jedes Datum", "Any date")) { period = nil; dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(tr("Fertig", "Done"), action: done) }
            }
        }
        .presentationDetents([.medium, .large])
        .onAppear(perform: load)
    }

    private func load() {
        switch period {
        case nil: break
        case .day(let d): kind = .day; date = d
        case .month(let m): kind = .month; month = calendar.component(.month, from: m); year = calendar.component(.year, from: m)
        case .year(let y): kind = .year; year = y
        case let .range(f, t): kind = .range; date = f; end = t
        }
    }

    private func done() {
        switch kind {
        case .day: period = .day(date)
        case .month: period = .month(calendar.date(from: DateComponents(year: year, month: month, day: 1)) ?? date)
        case .year: period = .year(year)
        case .range: period = .range(from: date, to: max(end, date))
        }
        dismiss()
    }
}

/// Any score range, down to one exact percentage: two sliders plus quick presets.
struct ScoreRangePicker: View {
    @Binding var range: ClosedRange<Int>
    @Environment(\.dismiss) private var dismiss
    @State private var low = 0.0
    @State private var high = 100.0

    private let presets: [(String, ClosedRange<Int>)] = [("< 55 %", 0...54), ("55–74 %", 55...74), ("≥ 75 %", 75...100), ("≥ 90 %", 90...100)]

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 18) {
                Text(Int(low) == Int(high) ? "\(Int(low)) %" : "\(Int(low)) – \(Int(high)) %")
                    .font(.display(.largeTitle)).foregroundStyle(Theme.ink).monospacedDigit()
                    .frame(maxWidth: .infinity)
                VStack(alignment: .leading, spacing: 4) {
                    Text(tr("Von", "From")).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    Slider(value: $low, in: 0...100, step: 1) { Text(tr("Von", "From")) }
                        .onChange(of: low) { _, v in if v > high { high = v } }
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text(tr("Bis", "To")).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    Slider(value: $high, in: 0...100, step: 1) { Text(tr("Bis", "To")) }
                        .onChange(of: high) { _, v in if v < low { low = v } }
                }
                HStack(spacing: 8) {
                    ForEach(presets, id: \.0) { label, r in
                        Button(label) { low = Double(r.lowerBound); high = Double(r.upperBound) }
                            .buttonStyle(.bordered).buttonBorderShape(.capsule)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding()
            .navigationTitle(tr("Bewertung", "Score"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(tr("Jede Bewertung", "Any score")) { range = 0...100; dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(tr("Fertig", "Done")) { range = Int(low)...Int(high); dismiss() } }
            }
        }
        .presentationDetents([.medium])
        .onAppear { low = Double(range.lowerBound); high = Double(range.upperBound) }
    }
}
