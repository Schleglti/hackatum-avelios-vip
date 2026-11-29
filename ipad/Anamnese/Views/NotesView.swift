import SwiftUI

/// Taking notes: the format's parts on the left, the selected part on the right as a native grouped form.
/// The first part is always "Fragen & Antworten": the questions you asked, the answers recorded by speech.
struct NotesView: View {
    @Environment(Store.self) private var store
    @Environment(Dictation.self) private var dictation
    let sessionID: NoteSession.ID
    let close: () -> Void
    @State private var selected = "qa"
    @State private var submitting = false
    @State private var demoSubmitting = false
    @State private var editingQuestion: AskedQuestion.ID?
    @State private var currentQuestion: AskedQuestion.ID?   // the question on display: highlighted in the list
    @State private var byPencil = false                     // opened by pointing the Pencil at it: writing starts at once
    @State private var submitAfterPage = false              // "Submit" on the last question: send once the page has closed
    @State private var editingParts = false

    private static let qa = "qa"

    var body: some View {
        @Bindable var store = store
        if let i = store.sessions.firstIndex(where: { $0.id == sessionID }) {
            let session = $store.sessions[i]
            GeometryReader { geo in
                // Narrow: the parts list shrinks to icons with their rings, so most of the width is for writing.
                let compact = geo.size.width < 880
                VStack(alignment: .leading, spacing: 10) {
                    header(session)
                    HStack(alignment: .top, spacing: compact ? 10 : 16) {
                        rail(session, compact: compact).frame(width: compact ? 56 : 220)
                        Form {
                            if selected == Self.qa {
                                QuestionsEditor(session: session, editing: $editingQuestion, current: $currentQuestion, byPencil: $byPencil)
                            } else if let section = session.wrappedValue.sections.first(where: { $0.id == selected }) {
                                SectionEditor(section: section, session: session)
                            }
                        }
                        .formStyle(.grouped)
                        .scrollContentBackground(.hidden)
                        .scrollDismissesKeyboard(.interactively)
                        .contentMargins(.top, 0, for: .scrollContent)
                        .id(selected)
                        .transition(.opacity)
                        // Questions: Next and Add always in reach, pinned under the list
                        .safeAreaInset(edge: .bottom) { if selected == Self.qa { questionBar(session) } }
                    }
                    .animation(.smooth(duration: 0.2), value: selected)
                }
            }
            .sheet(isPresented: $submitting) { SubmitSheet(session: session) }
            .fullScreenCover(isPresented: $demoSubmitting) { DemoSubmitFlow(session: session) }
            // Here, not inside the list: a list section is rebuilt when a row is added and would close the page.
            .fullScreenCover(isPresented: Binding(get: { editingQuestion != nil }, set: { if !$0 { editingQuestion = nil } }),
                             onDismiss: { if submitAfterPage { submitAfterPage = false; startSubmit(session.wrappedValue) } }) {
                if let qi = session.wrappedValue.questions.firstIndex(where: { $0.id == editingQuestion }) {
                    let count = session.wrappedValue.questions.count
                    QuestionPage(q: session.questions[qi], hand: session.wrappedValue.isDemo == true, locale: session.wrappedValue.language,
                                 pencil: byPencil, position: "\(qi + 1) / \(count)", isLast: qi == count - 1) {
                        // Next question: the following one, or a new empty one after the last
                        if qi + 1 < session.wrappedValue.questions.count { editingQuestion = session.wrappedValue.questions[qi + 1].id }
                        else { session.wrappedValue.questions.append(AskedQuestion()); editingQuestion = session.wrappedValue.questions.last?.id }
                    } onSubmit: {
                        submitAfterPage = true; editingQuestion = nil
                    }
                    .id(editingQuestion)   // a fresh page per question (pen state, focus)
                }
            }
            .onChange(of: editingQuestion) { _, id in if let id { currentQuestion = id } }
            .alert(tr("Spracherkennung", "Speech recognition"), isPresented: Binding(get: { dictation.error != nil }, set: { if !$0 { dictation.error = nil } })) {
                Button("OK") { dictation.error = nil }
            } message: { Text(dictation.error ?? "") }
            .onDisappear { dictation.stop() }
        }
    }

    private func startSubmit(_ s: NoteSession) {
        APIClient.captureScreen()   // the filled page as it is on screen, before the sending screen covers it
        if s.isDemo == true || store.live { demoSubmitting = true } else { submitting = true }   // both go to the website on the Mac
    }

    private func questionBar(_ session: Binding<NoteSession>) -> some View {
        let open = { (id: AskedQuestion.ID) in byPencil = false; currentQuestion = id; editingQuestion = id }
        return HStack(spacing: 12) {
            Button {   // the question after the one on display (after the last: a new one)
                if session.wrappedValue.isDemo == true {   // demo: each tap writes the next prepared answer, then the diagnosis
                    let qs = session.wrappedValue.questions
                    if let i = qs.indices.first(where: { $0 < Demo.answers.count && !Demo.answers[$0].isEmpty && qs[$0].answer.isEmpty }) {
                        withAnimation(.easeInOut(duration: 1.1)) { session.wrappedValue.questions[i].answer = Demo.answers[i]; currentQuestion = qs[i].id }
                    } else if (session.wrappedValue.extra ?? "").isEmpty {
                        withAnimation(.easeInOut(duration: 1.1)) { session.wrappedValue.extra = Demo.extra }
                    }
                    return
                }
                let qs = session.wrappedValue.questions
                let i = qs.firstIndex { $0.id == QuestionsEditor.shown(session.wrappedValue, currentQuestion) } ?? -1
                if i + 1 < qs.count { open(qs[i + 1].id) }
                else { session.wrappedValue.questions.append(AskedQuestion()); open(session.wrappedValue.questions.last!.id) }
            } label: {
                Label(tr("Nächste Frage", "Next question"), systemImage: "arrow.right").labelStyle(.titleAndIcon)
                    .font(.headline).frame(maxWidth: .infinity, minHeight: 50)
            }
            .buttonStyle(.glassProminent)
            Button {
                session.wrappedValue.questions.append(AskedQuestion()); open(session.wrappedValue.questions.last!.id)
            } label: {
                Label(tr("Frage hinzufügen", "Add question"), systemImage: "plus.bubble").labelStyle(.titleAndIcon)
                    .font(.headline).frame(maxWidth: .infinity, minHeight: 50)
            }
            .buttonStyle(.glass)
            // Presentation branch only: the pitch's slides on the Mac (web/present), from the headache case.
            if (session.wrappedValue.problem == .headache || session.wrappedValue.problem == .migraine) && !Self.isSimulator {
                Button { slide("back", session) } label: { Image(systemName: "chevron.left").font(.headline).frame(width: 50, height: 50) }
                    .buttonStyle(.glass).accessibilityLabel(Text(tr("Vorherige Folie", "Previous slide")))
                Button { slide("next", session) } label: {
                    Label(tr("Folie", "Slide"), systemImage: "chevron.right").labelStyle(.titleAndIcon)
                        .font(.headline).frame(minWidth: 110, minHeight: 50)
                }
                .buttonStyle(.glass)
            }
        }
        .padding(.horizontal, 20).padding(.vertical, 10)
        .background(Theme.page)   // solid: the list's last lines never show through the buttons
        .overlay(alignment: .top) { Rectangle().fill(Theme.hairline).frame(height: 1) }
    }

    // the slide buttons only on the real iPad; the simulator makes the app screenshots for the slides
    #if targetEnvironment(simulator)
    private static let isSimulator = true
    #else
    private static let isSimulator = false
    #endif

    /// The prepared case: every handwritten answer and the diagnosis, written in (shown for a moment before sending).
    private func fillPrepared(_ session: Binding<NoteSession>) {
        withAnimation(.easeInOut(duration: 1.1)) {
            for i in session.wrappedValue.questions.indices where i < Demo.answers.count && !Demo.answers[i].isEmpty && session.wrappedValue.questions[i].answer.isEmpty {
                session.wrappedValue.questions[i].answer = Demo.answers[i]
            }
            if (session.wrappedValue.extra ?? "").isEmpty { session.wrappedValue.extra = Demo.extra }
        }
    }

    /// The slide buttons. At the conversation the deck waits for the notes: there Next sends them (Submit) and the deck moves on.
    private func slide(_ cmd: String, _ session: Binding<NoteSession>) {
        guard let api = try? APIClient(store.serverURL) else { return }
        Task {
            let talk = (try? await api.presentation(cmd)) ?? false
            guard cmd == "next", talk, session.wrappedValue.status == .draft else { return }
            if session.wrappedValue.isDemo == true { fillPrepared(session); try? await Task.sleep(for: .seconds(0.8)) }   // never send an empty page
            startSubmit(session.wrappedValue)
        }
    }

    private func header(_ session: Binding<NoteSession>) -> some View {
        HStack(spacing: 12) {
            Button(action: close) {
                Image(systemName: "chevron.backward").font(.body.weight(.semibold)).foregroundStyle(Theme.med)
                    .frame(width: 36, height: 36)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.interactive(), in: .circle)
            .accessibilityLabel(Text(tr("Zurück", "Back")))
            VStack(alignment: .leading, spacing: 0) {
                TextField(tr("Patient", "Patient"), text: session.patientLabel).font(.display(.title2)).foregroundStyle(Theme.ink)
                Text(session.wrappedValue.templates.map(\.title).joined(separator: " + ")).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            ShareMenu(session: session.wrappedValue)
                .buttonStyle(.glass)
            Button {
                startSubmit(session.wrappedValue)
            } label: {
                Label(session.wrappedValue.status == .draft ? tr("Absenden", "Submit") : tr("Erneut senden", "Send again"), systemImage: "paperplane.fill")
            }
            .buttonStyle(.glassProminent)
        }
    }

    private func rail(_ session: Binding<NoteSession>, compact: Bool) -> some View {
        let hide: (String) -> Void = { id in
            withAnimation(.smooth) {
                _ = session.wrappedValue.hiddenSections.insert(id)
                if selected == id { selected = Self.qa }
            }
        }
        return ScrollView {
            VStack(alignment: .leading, spacing: 2) {
                railButton(id: Self.qa, title: tr("Fragen & Antworten", "Questions & answers"), symbol: "bubble.left.and.text.bubble.right",
                           detail: session.wrappedValue.questions.isEmpty ? nil : "\(session.wrappedValue.questions.count)", progress: nil, compact: compact)
                Rectangle().fill(Theme.hairline).frame(height: 1).padding(.vertical, 4)
                ForEach(session.wrappedValue.sections) { s in
                    // Remove a part: the minus in edit mode, a swipe to the left, or the context menu.
                    SwipeToRemove(enabled: !editingParts, onRemove: { hide(s.id) }) {
                        railButton(id: s.id, title: s.title, symbol: s.symbol, detail: nil, progress: session.wrappedValue.filled(s), compact: compact)
                    }
                    .overlay(alignment: .topLeading) {
                        if editingParts {
                            Button { hide(s.id) } label: {
                                Image(systemName: "minus.circle.fill").font(.title3).symbolRenderingMode(.palette)
                                    .foregroundStyle(.white, .red)
                            }
                            .buttonStyle(.plain)
                            .offset(x: -6, y: -6)
                            .transition(.scale.combined(with: .opacity))
                            .accessibilityLabel(Text(tr("\(s.title) entfernen", "Remove \(s.title)")))
                        }
                    }
                    .contextMenu {
                        Button(tr("Teil entfernen", "Remove part"), systemImage: "minus.circle", role: .destructive) { hide(s.id) }
                    }
                    .transition(.asymmetric(insertion: .scale(scale: 0.8).combined(with: .opacity), removal: .move(edge: .leading).combined(with: .opacity)))
                }

                // Add a part when something comes up during the conversation; only parts not shown yet.
                let hidden = session.wrappedValue.templates.flatMap(\.sections).filter { session.wrappedValue.hiddenSections.contains($0.id) }
                if !hidden.isEmpty {
                    Menu {
                        ForEach(hidden) { s in
                            Button { withAnimation(.smooth) { _ = session.wrappedValue.hiddenSections.remove(s.id); selected = s.id } } label: {
                                Label(s.title, systemImage: s.symbol)
                            }
                        }
                    } label: {
                        railAction(symbol: "plus", title: tr("Teil hinzufügen", "Add part"), compact: compact, dashed: true)
                    }
                    .padding(.top, 6)
                }
                Button { withAnimation(.smooth) { editingParts.toggle() } } label: {
                    railAction(symbol: editingParts ? "checkmark" : "pencil", title: editingParts ? tr("Fertig", "Done") : tr("Bearbeiten", "Edit"),
                               compact: compact, dashed: false)
                }
                .buttonStyle(.plain)
            }
            .padding(.top, 6).padding(.leading, 6)
        }
        .scrollIndicators(.hidden)
    }

    /// A rail-sized action (add part, edit), as big as the parts themselves.
    private func railAction(symbol: String, title: String, compact: Bool, dashed: Bool) -> some View {
        HStack(spacing: 8) {
            Image(systemName: symbol).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.med)
                .frame(width: compact ? 44 : 22, height: compact ? 44 : 22)
                .overlay { if dashed && compact { Circle().strokeBorder(Theme.med.opacity(0.5), style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])).frame(width: 36, height: 36) } }
            if !compact { Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.med); Spacer(minLength: 0) }
        }
        .padding(.horizontal, compact ? 0 : 8)
        .frame(minHeight: 44)
        .background { if dashed && !compact { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.med.opacity(0.5), style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])) } }
        .contentShape(.rect)
        .accessibilityLabel(Text(title))
    }

    private func railButton(id: String, title: String, symbol: String, detail: String?, progress: Double?, compact: Bool) -> some View {
        let on = selected == id
        return Button { selected = id } label: {
            Group {
                if compact {
                    ZStack {
                        if let progress { ProgressRing(value: progress, size: 36) }
                        Image(systemName: symbol).font(.subheadline).foregroundStyle(on ? Theme.med : .secondary)
                    }
                    .frame(width: 44, height: 44)
                    .background(on ? Theme.med.opacity(0.12) : .clear, in: .rect(cornerRadius: 12))
                } else {
                    HStack(spacing: 8) {
                        Image(systemName: symbol).font(.subheadline).frame(width: 22).foregroundStyle(on ? Theme.med : .secondary)
                        Text(title).font(.subheadline.weight(on ? .semibold : .regular)).foregroundStyle(Theme.ink)
                            .lineLimit(2).multilineTextAlignment(.leading)
                        Spacer(minLength: 4)
                        if let detail { Text(detail).font(.caption.monospacedDigit()).foregroundStyle(.secondary) }
                        if let progress { ProgressRing(value: progress, size: 16) }
                    }
                    .padding(.horizontal, 8)
                    .frame(minHeight: 40)
                    .background(on ? Theme.med.opacity(0.1) : .clear, in: .rect(cornerRadius: 10))
                }
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(title))
    }
}

/// Swipe a row to the left to remove it, like a list row: a red bin shows behind it while dragging.
struct SwipeToRemove<Content: View>: View {
    let enabled: Bool
    let onRemove: () -> Void
    @ViewBuilder var content: Content
    @State private var dx: CGFloat = 0

    var body: some View {
        content
            .offset(x: dx)
            .background(alignment: .trailing) {
                if dx < -8 {
                    Image(systemName: "trash.fill").font(.subheadline).foregroundStyle(.white)
                        .frame(width: max(-dx, 0), height: 40)
                        .background(Color.red, in: .rect(cornerRadius: 10))
                }
            }
            .gesture(
                DragGesture(minimumDistance: 24)
                    .onChanged { v in
                        guard enabled, abs(v.translation.width) > abs(v.translation.height) else { return }
                        dx = min(0, v.translation.width)
                    }
                    .onEnded { v in
                        if enabled, v.translation.width < -60, abs(v.translation.width) > abs(v.translation.height) { onRemove() }
                        withAnimation(.smooth(duration: 0.2)) { dx = 0 }
                    }
            )
    }
}

/// A label that shows only its icon when space is short.
struct AdaptiveLabel: LabelStyle {
    let iconOnly: Bool
    func makeBody(configuration: Configuration) -> some View {
        if iconOnly { configuration.icon } else { HStack(spacing: 6) { configuration.icon; configuration.title } }
    }
}

// MARK: - Section editor (native form sections)

struct SectionEditor: View {
    let section: TemplateSection
    @Binding var session: NoteSession

    var body: some View {
        ForEach(Array(groups.enumerated()), id: \.offset) { index, group in
            Section {
                ForEach(group.1) { FieldEditor(field: $0, session: $session) }
            } header: {
                if index == 0 {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(section.title).font(.display(.title2)).foregroundStyle(Theme.ink).textCase(nil)
                        if let g = group.0 { Text(g).font(.subheadline.weight(.semibold)).textCase(nil).padding(.top, 8) }
                    }
                } else if let g = group.0 {
                    Text(g).font(.subheadline.weight(.semibold)).textCase(nil)
                }
            } footer: {
                if index == 0, !section.hint.isEmpty, section.fields.count > 1 { Text(section.hint) }
            }
        }
    }

    /// Fields in their template order, grouped by their `group` (nil = no heading).
    private var groups: [(String?, [Field])] {
        var out: [(String?, [Field])] = []
        for f in section.fields {
            if let last = out.last, last.0 == f.group { out[out.count - 1].1.append(f) } else { out.append((f.group, [f])) }
        }
        return out
    }
}

/// One field as a form row: short fields as label + value, longer ones as label above a growing text area.
/// Dictation and pen sit as small icons at the end of the row.
struct FieldEditor: View {
    let field: Field
    @Binding var session: NoteSession
    @State private var pen = false
    @FocusState private var focused: Bool

    /// Demo: tapping an empty field types the prepared note into it, like writing live.
    private func typeDemoNote(_ isFocused: Bool) {
        guard isFocused, session.isDemo == true, text.wrappedValue.isEmpty, let note = Demo.notes[field.id]?.value else { return }
        let target = text
        Task {
            for ch in note {
                target.wrappedValue.append(ch)
                try? await Task.sleep(for: .milliseconds(ch == " " ? 35 : 22))
            }
        }
    }

    private var text: Binding<String> {
        Binding(get: { session.values[field.id] ?? "" }, set: { session.values[field.id] = $0 })
    }

    /// What you noted for this field during the interview, not yet in the write-up: tap to take it over.
    @ViewBuilder private var fromNotes: some View {
        let notes = session.questions.filter { $0.note == field.id && !$0.answer.isEmpty && !text.wrappedValue.localizedCaseInsensitiveContains($0.answer) }.map(\.answer)
        if !notes.isEmpty {
            Button {
                text.wrappedValue = ([text.wrappedValue] + notes).filter { !$0.isEmpty }.joined(separator: ", ")
            } label: {
                Label(tr("Aus deinen Notizen: ", "From your notes: ") + notes.joined(separator: ", "), systemImage: "arrow.down.doc")
                    .font(.subheadline).foregroundStyle(Theme.med)
                    .padding(.horizontal, 12).padding(.vertical, 6)
                    .background(Theme.med.opacity(0.1), in: .capsule)
            }
            .buttonStyle(.borderless)
        }
    }

    private var drawing: Binding<Data?> {
        Binding(get: { session.drawings?[field.id] }, set: { d in
            var all = session.drawings ?? [:]
            all[field.id] = d
            session.drawings = all.isEmpty ? nil : all
        })
    }

    var body: some View {
        switch field.kind {
        case .line:
            // label above, text below and left-aligned (like the longer fields), so long entries wrap cleanly
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(field.label).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                    Spacer()
                    accessories
                }
                // Writing with the Apple Pencil straight into the field turns it into text (Scribble).
                TextField(field.hint.isEmpty ? field.label : field.hint, text: text, axis: .vertical)
                    .foregroundStyle(Theme.ink)
                    .focused($focused)
                    .onChange(of: focused) { _, f in typeDemoNote(f) }
                fromNotes
            }
            .padding(.vertical, 2)
            if pen { pad }
        case .text:
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(field.label).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                    Spacer()
                    accessories
                }
                TextField(field.hint.isEmpty ? field.label : field.hint, text: text, axis: .vertical)
                    .lineLimit(3...14)
                    .focused($focused)
                    .onChange(of: focused) { _, f in typeDemoNote(f) }
                fromNotes
            }
            .padding(.vertical, 2)
            if pen { pad }
        case .number(let unit):
            LabeledContent(field.label) {
                HStack(spacing: 6) {
                    TextField("0", text: text).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(maxWidth: 120)
                        .focused($focused)
                        .onChange(of: focused) { _, f in typeDemoNote(f) }
                    Text(unit).foregroundStyle(.secondary)
                }
            }
        case .packYears:
            LabeledContent(field.label) {
                Text(session.packYears.map { String(format: "%.1f", $0) } ?? "–")
                    .font(.body.monospacedDigit().weight(.semibold))
                    .foregroundStyle(session.packYears == nil ? Color.secondary : Theme.med)
                    .contentTransition(.numericText())
                    .animation(.smooth, value: session.packYears)
            }
        case .redFlag:
            LabeledContent {
                Picker(field.label, selection: Binding(get: { session.redFlags[field.id] ?? .notAsked }, set: { session.redFlags[field.id] = $0 })) {
                    ForEach(RedFlagAnswer.allCases, id: \.self) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
                .frame(maxWidth: 300)
            } label: {
                Text(field.label).foregroundStyle((session.redFlags[field.id] ?? .notAsked) == .present ? Theme.redFlag : Theme.ink)
            }
        case .medications:
            MedicationEditor(meds: $session.medications, german: session.language.hasPrefix("de"), demo: session.isDemo == true)
        case .bodyMap:
            VStack(alignment: .leading, spacing: 8) {
                Text(field.label).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                BodyMapField(session: $session)
            }
            .padding(.vertical, 4)
        }
    }

    private var accessories: some View {
        HStack(spacing: 4) {
            DictationButton(id: field.id, text: text, locale: session.language)
            PenButton(on: $pen, hasInk: drawing.wrappedValue != nil)
        }
    }

    private var pad: some View {
        HandwritingPad(drawingData: drawing, languages: [session.language, "de-DE", "en-US"]) { t in
            text.wrappedValue = text.wrappedValue.isEmpty ? t : text.wrappedValue + " " + t
        }
    }
}

/// Opens the handwriting pad under a field; a dot shows that ink is saved there.
struct PenButton: View {
    @Binding var on: Bool
    let hasInk: Bool
    var body: some View {
        Button { withAnimation(.smooth(duration: 0.25)) { on.toggle() } } label: {
            Image(systemName: on ? "pencil.tip.crop.circle.fill" : "pencil.tip.crop.circle")
                .font(.title3)
                .foregroundStyle(Theme.med)
                .overlay(alignment: .topTrailing) { if hasInk && !on { Circle().fill(Theme.med).frame(width: 7, height: 7) } }
                .frame(width: 34, height: 34)
                .contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(Text(on ? tr("Handschrift schließen", "Close handwriting") : tr("Mit dem Stift schreiben", "Write with the pen")))
    }
}

/// The medication plan: one row per drug (swipe to delete), the Wirkstoff on top, then Dosis · x-x-x · Darreichung · seit.
struct MedicationEditor: View {
    @Binding var meds: [Medication]
    let german: Bool
    var demo = false

    var body: some View {
        let h = german ? ["Wirkstoff", "Dosis", "x-x-x", "Darreichung", "seit"] : ["Drug", "Dose", "Schedule", "Route", "Since"]
        ForEach($meds) { $m in
            VStack(alignment: .leading, spacing: 6) {
                TextField(h[0], text: $m.wirkstoff).font(.body.weight(.semibold))
                HStack(spacing: 10) {
                    TextField(h[1], text: $m.dosis)
                    Divider()
                    TextField(h[2], text: $m.schema)
                    Divider()
                    TextField(h[3], text: $m.darreichung)
                    Divider()
                    TextField(h[4], text: $m.seit)
                }
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.vertical, 2)
        }
        .onDelete { meds.remove(atOffsets: $0) }
        Button { withAnimation { meds.append(demo && meds.isEmpty ? Demo.medication : Medication()) } } label: {
            Label(tr("Medikament hinzufügen", "Add medication"), systemImage: "plus.circle.fill")
        }
    }
}

// MARK: - Questions asked + speech

struct QuestionsEditor: View {
    @Binding var session: NoteSession
    @Environment(Dictation.self) private var dictation
    @State private var playing = false

    /// Doctor's scrawl for the demo: Homemade Apple in the ink of a Pencil note on the iPad (black, white in dark mode).
    static func scrawl(_ size: CGFloat) -> Font { .custom("HomemadeApple-Regular", size: size, relativeTo: .body) }
    static let ink = Theme.ink

    /// Demo: the next prewritten question gets its handwritten answer (Demo.answers; the empty one is skipped on purpose),
    /// then the conclusion under "Extra". Otherwise "Add question" adds an empty question.
    private var nextDemoAnswer: Int? {
        session.questions.indices.first { $0 < Demo.answers.count && !Demo.answers[$0].isEmpty && session.questions[$0].answer.isEmpty }
    }
    private var demoDone: Bool { nextDemoAnswer == nil && !(session.extra ?? "").isEmpty }

    private func writeNextAnswer() {
        playing = true
        let binding = $session, i = nextDemoAnswer
        Task {
            withAnimation(.easeInOut(duration: 1.1)) {
                if let i { binding.wrappedValue.questions[i].answer = Demo.answers[i]; current = binding.wrappedValue.questions[i].id }
                else { binding.wrappedValue.extra = Demo.extra }
            }
            try? await Task.sleep(for: .seconds(1.1))
            playing = false
        }
    }

    @Binding var editing: AskedQuestion.ID?
    @Binding var current: AskedQuestion.ID?
    @Binding var byPencil: Bool
    @State private var hoverTask: Task<Void, Never>?
    @State private var quietUntil = Date.distantPast   // just closed: a Pencil still over the row must not reopen it

    /// The question on display: the one last opened, else the first without an answer.
    static func shown(_ session: NoteSession, _ current: AskedQuestion.ID?) -> AskedQuestion.ID? {
        if let current, session.questions.contains(where: { $0.id == current }) { return current }
        return (session.questions.first { $0.answer.isEmpty } ?? session.questions.first)?.id
    }
    private var shown: AskedQuestion.ID? { Self.shown(session, current) }

    private func open(_ id: AskedQuestion.ID, pencil: Bool) {
        byPencil = pencil; current = id; editing = id
    }

    /// Pointing the Pencil at a question (hover, Apple Pencil Pro / USB-C on M2 iPads) opens it ready to write.
    private func hover(_ id: AskedQuestion.ID, _ phase: HoverPhase) {
        hoverTask?.cancel()
        guard case .active = phase else { return }
        hoverTask = Task {
            try? await Task.sleep(for: .seconds(0.35))   // a short rest, not every fly-over
            guard !Task.isCancelled, editing == nil, Date.now > quietUntil else { return }
            open(id, pencil: true)
        }
    }

    @Environment(Store.self) private var store

    var body: some View {
        // Live (the website's default): talk to Emma; the prewritten next-question flow is the website's Demo box.
        if store.live && session.isDemo != true {
            Section { TalkToEmma(session: $session) }
        }
        Section {
            ForEach($session.questions) { $q in
                let hand = session.isDemo == true
                let isShown = q.id == shown
                HStack(alignment: .top) {
                    // Tap opens the whole screen for writing; the row only shows what is there.
                    Button { open(q.id, pencil: false) } label: {
                        VStack(alignment: .leading, spacing: 6) {
                            // The question is prewritten, typed; the answer is what you noted during the talk.
                            Text(q.question.isEmpty ? tr("Deine Frage", "Your question") : q.question)
                                .font(.headline)
                                .foregroundStyle(q.question.isEmpty ? AnyShapeStyle(.tertiary) : AnyShapeStyle(Theme.ink))
                            // An empty answer stays empty here; the evaluation marks what was asked but not written.
                            Group {
                                if hand, Demo.ink[q.answer] != nil {
                                    Ink(text: q.answer, scale: 0.8).transition(.write)
                                } else {
                                    // Empty stays empty: no placeholder, just room to write.
                                    Text(q.answer.isEmpty ? " " : q.answer)
                                        .font(.body)   // converted or typed: plain text; only real ink crops look handwritten
                                        .underline(q.answer.hasSuffix("!"))  // what the student marked as important
                                        .foregroundStyle(q.answer.isEmpty ? AnyShapeStyle(.tertiary) : AnyShapeStyle(hand ? Self.ink : Color.secondary))
                                        .padding(.horizontal, hand ? 8 : 0).padding(.vertical, hand ? 4 : 0)
                                }
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .onContinuousHover { hover(q.id, $0) }
                    .accessibilityHint(Text(tr("Öffnet die Frage im Vollbild", "Opens the question full screen")))
                    RecordAnswerButton(q: $q, locale: session.language)
                }
                .padding(.vertical, 2)
                .overlay(alignment: .leading) {   // the question on display
                    if isShown { Capsule().fill(Theme.med).frame(width: 4).padding(.vertical, 2).offset(x: -14) }
                }
                .listRowBackground(isShown ? Theme.med.opacity(0.07) : nil)
                .accessibilityAddTraits(isShown ? .isSelected : [])
            }
            .onDelete { session.questions.remove(atOffsets: $0) }
            VStack(alignment: .leading, spacing: 4) {
                Text(tr("Mögliche Diagnosen", "Possible diagnoses")).font(.headline).foregroundStyle(Theme.ink)
                if session.isDemo == true, let e = session.extra, Demo.ink[e] != nil {
                    Ink(text: e, scale: 0.8).transition(.write)
                } else {
                TextField("", text: Binding(get: { session.extra ?? "" }, set: { session.extra = $0 }), axis: .vertical)
                    .font(.body)
                    .padding(.horizontal, session.isDemo == true ? 8 : 0).padding(.vertical, session.isDemo == true ? 4 : 0)
                }
            }
            .padding(.vertical, 2)
            if session.isDemo == true {
                if demoDone, Demo.notes.keys.contains(where: { (session.values[$0] ?? "").isEmpty }) {
                    // The homework: every part of the template written up from the interview (the aura stays out, as in the notes).
                    Button {
                        withAnimation(.smooth) {
                            for (id, note) in Demo.notes where (session.values[id] ?? "").isEmpty { session.values[id] = note.value }
                            if session.medications.allSatisfy({ $0.wirkstoff.isEmpty }) { session.medications = [Demo.medication] }
                        }
                    } label: {
                        Label(tr("Alle Teile ausformulieren", "Write up all parts"), systemImage: "doc.text")
                    }
                }
            }

        } header: {
            Text(tr("Fragen & Antworten", "Questions & answers")).font(.display(.title2)).foregroundStyle(Theme.ink).textCase(nil)
                .onAppear { QuestionTemplate.relocalize(&session) }
                .onChange(of: AppSettings.shared.language) { QuestionTemplate.relocalize(&session) }
        } footer: {
            Text(tr("Fragen vorab notieren, Antworten im Gespräch. Mit dem Stift auf eine Frage zeigen öffnet sie zum Schreiben.",
                    "Questions written beforehand, answers during the talk. Point the Pencil at a question to write in it."))
        }
        .onChange(of: editing) { _, id in if id == nil { quietUntil = .now.addingTimeInterval(1.5) } }
    }
}

/// Record the patient's answer into a question, appended to what is there.
struct RecordAnswerButton: View {
    @Environment(Dictation.self) private var dictation
    @Binding var q: AskedQuestion
    let locale: String

    var body: some View {
        let id = "a-\(q.id)"
        let on = dictation.isRecording(id)
        Button {
            let base = q.answer
            dictation.toggle(id, locale: locale) { t in q.answer = base.isEmpty ? t : base + " " + t }
        } label: {
            Image(systemName: on ? "stop.circle.fill" : "waveform.circle")
                .font(.title3).foregroundStyle(on ? .red : Theme.med)
                .symbolEffect(.pulse, isActive: on)
                .frame(width: 44, height: 44).contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(Text(on ? tr("Aufnahme beenden", "Stop recording") : tr("Antwort aufnehmen", "Record answer")))
    }
}

/// One question on the whole screen, like a notes page: type with the keyboard, or write with the Pencil
/// via the pen circle and convert it to text; dictate or record either way.
struct QuestionPage: View {
    @Environment(\.dismiss) private var dismiss
    @Binding var q: AskedQuestion
    let hand: Bool
    let locale: String
    var pencil = false          // opened by the Pencil: the answer's writing pad is open at once
    var position = ""
    var isLast = false
    var onNext: () -> Void = {}
    var onSubmit: () -> Void = {}
    @State private var penQuestion = false
    @State private var penAnswer = false
    // shortcut: the ink stays only while the page is open (the converted text is kept); persist it per question if wanted.
    @State private var questionInk: Data?
    @State private var answerInk: Data?
    @FocusState private var focus: Bool?  // true = question, false = answer
    @State private var converted: [Bool: String] = [:]  // per part (true = question): the text "Convert to text" appended

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    part(tr("Frage", "Question"), text: $q.question, ink: $questionInk, pen: $penQuestion, size: 26, big: true) {
                        DictationButton(id: "q-\(q.id)", text: $q.question, locale: locale)
                    }
                    part(tr("Antwort des Patienten", "Patient's answer"), text: $q.answer, ink: $answerInk, pen: $penAnswer, size: 22, big: false) {
                        RecordAnswerButton(q: $q, locale: locale)
                    }
                    if isLast {   // the questions are done: send, ask one more, or look over everything
                        HStack(spacing: 12) {
                            Button(action: onNext) {
                                Label(tr("Frage hinzufügen", "Add question"), systemImage: "plus.bubble").font(.headline).frame(maxWidth: .infinity, minHeight: 50)
                            }
                            .buttonStyle(.glass)
                            Button { dismiss() } label: {
                                Label(tr("Übersicht", "Overview"), systemImage: "list.bullet").font(.headline).frame(maxWidth: .infinity, minHeight: 50)
                            }
                            .buttonStyle(.glass)
                            Button(action: onSubmit) {
                                Label(tr("Absenden", "Submit"), systemImage: "paperplane.fill").font(.headline).frame(maxWidth: .infinity, minHeight: 50)
                            }
                            .buttonStyle(.glassProminent)
                        }
                        .padding(.top, 6)
                    } else {
                        Button(action: onNext) {   // straight on to the next question
                            Label(tr("Nächste Frage", "Next question"), systemImage: "arrow.right")
                                .font(.headline).frame(maxWidth: .infinity, minHeight: 50)
                        }
                        .buttonStyle(.glassProminent)
                        .padding(.top, 6)
                    }
                }
                .padding(24)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Theme.page.ignoresSafeArea())
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) { Text(position).font(.subheadline.monospacedDigit()).foregroundStyle(.secondary) }
                ToolbarItem(placement: .confirmationAction) { Button(tr("Fertig", "Done")) { dismiss() } }
            }
            .onAppear {
                if pencil { if q.question.isEmpty { penQuestion = true } else { penAnswer = true } }
                else if q.question.isEmpty { focus = true }
            }
        }
    }

    private func part(_ title: String, text: Binding<String>, ink: Binding<Data?>, pen penOn: Binding<Bool>, size: CGFloat, big: Bool, @ViewBuilder accessory: () -> some View) -> some View {
        let pen = penOn.wrappedValue
        return VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 4) {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
                Spacer()
                accessory()
                PenButton(on: penOn, hasInk: ink.wrappedValue != nil)
            }
            TextEditor(text: text)
                .font(big ? .title2.weight(.semibold) : .title3)   // "Convert to text" gives plain computer text
                .foregroundStyle(Theme.ink)
                .focused($focus, equals: big)
                .scrollContentBackground(.hidden)
                .contentMargins(.horizontal, hand ? 10 : 0, for: .scrollContent)
                .padding(12)
                .frame(minHeight: pen ? 80 : (big ? 160 : 320))
                .fixedSize(horizontal: false, vertical: pen)
                .background(Theme.field, in: .rect(cornerRadius: Theme.cornerRadius))
                .onContinuousHover { if case .active = $0, !penOn.wrappedValue { withAnimation(.smooth(duration: 0.25)) { penOn.wrappedValue = true } } }  // Pencil pointed at it: write
            if pen {
                HandwritingPad(drawingData: ink, languages: [locale, "de-DE", "en-US"], height: big ? 220 : 320) { t in
                    let add = text.wrappedValue.isEmpty ? t : " " + t
                    text.wrappedValue += add
                    converted[big, default: ""] += add
                } onClear: {   // clearing the board takes its converted text out of the field again
                    let add = converted[big] ?? ""
                    if !add.isEmpty, text.wrappedValue.hasSuffix(add) { text.wrappedValue.removeLast(add.count) }
                    else if !add.isEmpty { text.wrappedValue = text.wrappedValue.replacingOccurrences(of: add.trimmingCharacters(in: .whitespaces), with: "").trimmingCharacters(in: .whitespaces) }
                    converted[big] = nil
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .animation(.smooth(duration: 0.25), value: pen)
    }
}

/// A small microphone that dictates into `text`, keeping what was there before.
struct DictationButton: View {
    @Environment(Dictation.self) private var dictation
    let id: String
    @Binding var text: String
    let locale: String

    var body: some View {
        let on = dictation.isRecording(id)
        Button {
            let base = text
            dictation.toggle(id, locale: locale) { t in text = base.isEmpty ? t : base + " " + t }
        } label: {
            Image(systemName: on ? "stop.circle.fill" : "mic.circle")
                .font(.title3)
                .foregroundStyle(on ? .red : Theme.med)
                .symbolEffect(.pulse, isActive: on)
                .frame(width: 34, height: 34)
                .contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(Text(on ? tr("Diktat beenden", "Stop dictation") : tr("Diktieren", "Dictate")))
    }
}


/// A note as it was written: the scanned ink when the demo has it, else the text in the given font.
struct Ink: View {
    @Environment(\.colorScheme) private var scheme
    let text: String
    var font: Font = .body
    var scale = 0.75

    var body: some View {
        if let name = Demo.ink[text], let img = UIImage(named: name) {
            Image(uiImage: img).renderingMode(scheme == .dark ? .template : .original).resizable().scaledToFit()
                .foregroundStyle(.white)   // dark mode: the ink in white, like chalk on the dark page
                .frame(width: img.size.width * scale, height: img.size.height * scale, alignment: .leading)
                .accessibilityLabel(Text(text))
        } else {
            Text(text).font(font)
        }
    }
}

/// Reveals a view from left to right, like a pen writing it.
struct Wipe: ViewModifier {
    var progress: CGFloat
    func body(content: Content) -> some View {
        content.mask(alignment: .leading) { GeometryReader { g in Rectangle().frame(width: g.size.width * progress) } }
    }
}
extension AnyTransition { static var write: AnyTransition { .modifier(active: Wipe(progress: 0), identity: Wipe(progress: 1)) } }
