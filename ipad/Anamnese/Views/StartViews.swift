import SwiftUI

/// A page title in the display serif, above a native grouped form.
struct FormPage<Content: View>: View {
    let title: String
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.display(.largeTitle)).foregroundStyle(Theme.ink).padding(.horizontal, 20)
            Form { content }
                .formStyle(.grouped)
                .scrollContentBackground(.hidden)
                .contentMargins(.top, 4, for: .scrollContent)
        }
    }
}

/// Start: who, which problem, which format, go.
struct NewSessionView: View {
    @Environment(Store.self) private var store
    let onStart: (NoteSession.ID) -> Void
    @State private var format = Templates.germanAnamnese.id
    @State private var problem = Leitproblem.general
    @State private var label = ""
    @State private var parts = NewSessionView.parts(for: Templates.germanAnamnese.id, problem: .general)
    @State private var pickingParts = false

    static func parts(for format: String, problem: Leitproblem) -> Set<String> {
        let all = Templates.byID(format)?.sections ?? []
        if problem == .headache, format == Templates.germanAnamnese.id { return Demo.parts }
        return Set(all.filter { !$0.optional }.map(\.id)).union(problem.sections.filter { id in all.contains { $0.id == id } })
    }

    var body: some View {
        FormPage(title: tr("Neue Anamnese", "New history")) {
            Section {
                // The website shows a 4-digit code (and a QR the Camera app opens AMI with); joined, it shows "paired".
                HStack {
                    Label(tr("Sitzung beitreten", "Join session"), systemImage: "link").foregroundStyle(Theme.ink)
                    Spacer()
                    TextField("0000", text: Binding(get: { store.sessionCode }, set: { store.sessionCode = String($0.filter(\.isNumber).prefix(4)) }))
                        .keyboardType(.numberPad).multilineTextAlignment(.trailing).font(.body.monospacedDigit().weight(.semibold)).frame(maxWidth: 120)
                }
            } header: { Text(tr("Web-Anwendung", "Web app")) } footer: {
                Text(store.sessionCode.count == 4 ? tr("Mit Sitzung \(store.sessionCode) verbunden. Die Website zeigt die Auswertung.", "Joined session \(store.sessionCode). The website shows the evaluation.")
                     : tr("Code von der Website eingeben oder den QR-Code mit der Kamera scannen.", "Enter the code from the website, or scan its QR code with the camera."))
            }
            Section {
                TextField(tr("z. B. Herr M., 65 J.", "e.g. Mr M., 65"), text: $label)
            } header: { Text(tr("Patient", "Patient")) } footer: { Text(tr("Nur Kürzel, kein Name.", "Initials only.")) }

            Section(tr("Format", "Format")) {
                ForEach(Templates.all) { t in
                    Button { format = t.id; parts = Self.parts(for: t.id, problem: problem) } label: {
                        HStack(spacing: 12) {
                            IconBadge(symbol: t.symbol, size: 30)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(t.title).foregroundStyle(Theme.ink)
                                Text(t.subtitle).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            if format == t.id { Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(Theme.med) }
                        }
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(format == t.id ? .isSelected : [])
                }
            }

            // The case on top (presets tick a typical set); the full list opens in a sheet.
            Section {
                Picker(tr("Fall", "Case"), selection: Binding(get: { problem }, set: { problem = $0; parts = Self.parts(for: format, problem: $0) })) {
                    ForEach(Leitproblem.choices) { p in Text(p.label).tag(p) }
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            } header: { Text(tr("Fall", "Case")) }
            .listSectionSpacing(.compact)
            // Own section so the row is rounded on all four corners.
            Section {
                Button { pickingParts = true } label: {
                    HStack {
                        Label(tr("Teile auswählen", "Choose parts"), systemImage: "checklist").foregroundStyle(Theme.ink)
                        Spacer()
                        Text("\(parts.count) / \(Templates.byID(format)?.sections.count ?? 0)").foregroundStyle(.secondary).monospacedDigit()
                        Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }
            .sheet(isPresented: $pickingParts) { PartsPicker(sections: Templates.byID(format)?.sections ?? [], parts: $parts) }

            Section {
                Button {
                    // Headache opens the prepared case (Emma Clarke); for us, the audience sees a normal start.
                    // live (the Mac runs stage_server.py --live): the same headache questions, nothing prepared
                    // presentation branch: the headache case is always the prepared question path (Next question = checkpoints),
                    // also live, where Emma answers by voice on the Mac
                    var s = problem == .headache && format == Templates.germanAnamnese.id ? Demo.makeSession()
                        : NoteSession(patientLabel: label.isEmpty ? tr("Patient", "Patient") : label, templateIDs: [format], problem: problem, parts: parts)
                    if problem == .headache { s.hiddenSections = Set((Templates.byID(format)?.sections ?? []).map(\.id)).subtracting(parts) }
                    // the demo is repeatable: a new demo replaces the previous demo note and its evaluation
                    if s.isDemo == true { store.sessions.removeAll { $0.isDemo == true } }
                    store.sessions.append(s)
                    if store.live, s.isDemo != true, let api = try? APIClient(store.serverURL) {   // live: Emma starts talking (the pitch starts her from the slides)
                        let code = store.sessionCode
                        Task { try? await api.startConversation(code: code) }
                    }
                    label = ""
                    onStart(s.id)
                } label: {
                    Label(tr("Notizen beginnen", "Start notes"), systemImage: "square.and.pencil").frame(maxWidth: .infinity)
                }
                .buttonStyle(.glassProminent)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            }
        }
    }
}

/// The format's parts as a native checklist in a sheet.
struct PartsPicker: View {
    let sections: [TemplateSection]
    @Binding var parts: Set<String>
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List(sections) { sec in
                Button {
                    if parts.contains(sec.id) { parts.remove(sec.id) } else { parts.insert(sec.id) }
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: sec.symbol).foregroundStyle(Theme.med).frame(width: 24)
                        Text(sec.title).foregroundStyle(Theme.ink)
                        Spacer()
                        if parts.contains(sec.id) { Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(Theme.med) }
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(parts.contains(sec.id) ? .isSelected : [])
            }
            .navigationTitle(tr("Teile", "Parts"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(tr("Fertig", "Done")) { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

struct DraftsView: View {
    @Environment(Store.self) private var store
    let open: (NoteSession.ID) -> Void

    var body: some View {
        FormPage(title: tr("Notizen", "Notes")) {
            if store.drafts.isEmpty {
                ContentUnavailableView(tr("Keine offenen Notizen", "No open notes"), systemImage: "square.and.pencil")
                    .listRowBackground(Color.clear)
            } else {
                Section {
                    ForEach(store.drafts) { s in
                        Button { open(s.id) } label: {
                            HStack(spacing: 12) {
                                IconBadge(symbol: s.problem?.symbol ?? s.templates.first?.symbol ?? "doc.text.fill", size: 32)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(s.patientLabel).foregroundStyle(Theme.ink).lineLimit(1)
                                    Text(s.created, format: .dateTime.day().month().hour().minute()).font(.caption).foregroundStyle(.secondary)
                                }
                                Spacer()
                                ProgressRing(value: s.sections.isEmpty ? 0 : s.sections.map(s.filled).reduce(0, +) / Double(s.sections.count), size: 20)
                                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
                            }
                            .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                    }
                    .onDelete { offsets in offsets.map { store.drafts[$0].id }.forEach(store.delete) }
                }
            }
        }
    }
}

struct SettingsView: View {
    @Environment(Store.self) private var store
    @Environment(AppSettings.self) private var settings

    var body: some View {
        @Bindable var store = store
        @Bindable var settings = settings
        FormPage(title: tr("Einstellungen", "Settings")) {
            Section {
                Picker(tr("Sprache", "Language"), selection: $settings.language) {
                    Text("Deutsch").tag("de")
                    Text("English").tag("en")
                }
            } footer: { Text(tr("Für App, Formate und Spracherkennung.", "For the app, formats and speech recognition.")) }

            Section(tr("Web-Anwendung", "Web app")) {
                TextField("http://192.168.0.10:8800", text: $store.serverURL)
                    .textInputAutocapitalization(.never).keyboardType(.URL).autocorrectionDisabled()
                TextField(tr("Untersucher", "Examiner"), text: $store.examiner)
            }

            Section(tr("Formate", "Formats")) {
                ForEach(Templates.all) { t in
                    DisclosureGroup {
                        ForEach(t.sections) { s in
                            Label {
                                HStack {
                                    Text(s.title)
                                    if s.optional { Text(tr("optional", "optional")).font(.caption).foregroundStyle(.secondary) }
                                }
                            } icon: { Image(systemName: s.symbol).foregroundStyle(Theme.med) }
                        }
                    } label: {
                        Label { VStack(alignment: .leading, spacing: 1) { Text(t.title); Text(t.subtitle).font(.caption).foregroundStyle(.secondary) } }
                            icon: { IconBadge(symbol: t.symbol, size: 28) }
                    }
                }
            }

            Section {
                Toggle(tr("Beispiel-Auswertungen", "Example evaluations"), isOn: Binding(get: { store.hasSamples }, set: { store.setSamples($0) }))
            } footer: {
                Text(tr("Notizen bleiben auf dem iPad, bis du sie absendest. Audio wird nicht gespeichert. Die Auswertung ist KI-Übungsfeedback, keine Note.",
                        "Notes stay on the iPad until you submit them. Audio is not stored. Evaluations are AI practice feedback, not a grade."))
            }
        }
    }
}
