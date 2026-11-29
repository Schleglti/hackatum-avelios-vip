import SwiftUI

@main
struct AnamneseApp: App {
    @State private var store = Store()
    @State private var dictation = Dictation()
    @State private var settings = AppSettings.shared
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(dictation)
                .environment(settings)
                .environment(\.locale, settings.locale)
                .onOpenURL { store.join($0) }
                // While AMI is open it checks in with the Mac every 3 s, so the website knows the iPad is ready.
                .task(id: phase == .active) {
                    guard phase == .active else { return }
                    while !Task.isCancelled {
                        if let api = try? APIClient(store.serverURL), let live = try? await api.checkIn(code: store.sessionCode) { store.live = live }
                        try? await Task.sleep(for: .seconds(3))
                    }
                }
        }
    }
}

enum MenuItem: String, CaseIterable, Identifiable {
    case new, drafts, evaluations, settings
    var id: Self { self }
    var title: String {
        switch self {
        case .new: tr("Neue Anamnese", "New history")
        case .drafts: tr("Notizen", "Notes")
        case .evaluations: tr("Auswertungen", "Evaluations")
        case .settings: tr("Einstellungen", "Settings")
        }
    }
    var symbol: String {
        switch self {
        case .new: "plus.rectangle.on.rectangle"
        case .drafts: "square.and.pencil"
        case .evaluations: "chart.bar.doc.horizontal"
        case .settings: "gearshape"
        }
    }
}

/// The page: the med cross top-left; one line from it frames the page, and the menu's border joins
/// that frame at the top and the bottom. The content sits inside the frame, right of the menu.
struct RootView: View {
    @Environment(Store.self) private var store
    @State private var menuOpen = true
    @State private var item: MenuItem = .new
    @State private var openSession: NoteSession.ID?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var menuWidth: CGFloat { menuOpen ? Theme.menuOpen : Theme.menuClosed }

    var body: some View {
        ZStack(alignment: .topLeading) {
            Theme.page.ignoresSafeArea()

            MedFrameLines(menuWidth: menuWidth)
                .stroke(Theme.med.opacity(0.45), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .allowsHitTesting(false)
                .accessibilityHidden(true)

            header
            menu
            content
                .padding(.leading, menuWidth + 24)
                .padding(.top, Theme.crossCenter.y + 18)
                .padding(.trailing, Theme.inset + 22)
                .padding(.bottom, Theme.inset + 8)
                .clipped()

            // The cross, on top of everything so nothing else takes its tap: opens or closes the menu.
            Button { toggleMenu() } label: {
                MedCross().fill(Theme.med.gradient)
                    .frame(width: Theme.crossArm * 2 + 4, height: Theme.crossArm * 2 + 4)
                    .shadow(color: Theme.med.opacity(0.35), radius: 6, y: 2)
                    .frame(width: Theme.minTapTarget, height: Theme.minTapTarget)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .offset(x: Theme.crossCenter.x - Theme.minTapTarget / 2, y: Theme.crossCenter.y - Theme.minTapTarget / 2)
            .accessibilityLabel(Text(menuOpen ? tr("Menü schließen", "Close menu") : tr("Menü öffnen", "Open menu")))
        }
        // Opening a note folds the menu away: the writing area gets the room.
        .onChange(of: openSession) { _, id in
            if id != nil, menuOpen { toggleMenu() }
        }
    }

    private func toggleMenu() {
        withAnimation(reduceMotion ? nil : .spring(duration: 0.45, bounce: 0.18)) { menuOpen.toggle() }
    }

    /// Name and logo above the top line, never on it.
    private var header: some View {
        HStack(alignment: .lastTextBaseline, spacing: 10) {
            Text("AMI").font(.display(.title)).foregroundStyle(Theme.ink)
        }
        .padding(.leading, Theme.crossCenter.x + Theme.crossArm + 18)
        .frame(height: Theme.crossCenter.y - 8, alignment: .bottom)
    }

    private var menu: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(MenuItem.allCases) { m in
                Button {
                    item = m
                    openSession = nil
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: m.symbol).font(.title3).frame(width: 28)
                        if menuOpen {
                            Text(m.title).font(.body.weight(item == m ? .semibold : .regular))
                            Spacer()
                            if let n = count(m) { Text("\(n)").font(.caption.monospacedDigit()).foregroundStyle(.secondary) }
                        }
                    }
                    .foregroundStyle(item == m ? Theme.med : Theme.ink)
                    .padding(.horizontal, 10)
                    .frame(minHeight: Theme.minTapTarget)
                    .background(item == m ? Theme.med.opacity(0.1) : .clear, in: .rect(cornerRadius: 14))
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(m.title))
            }
            Spacer()
            Button { toggleMenu() } label: {
                Image(systemName: menuOpen ? "sidebar.leading" : "sidebar.trailing")
                    .font(.title3)
                    .foregroundStyle(Theme.med)
                    .frame(width: Theme.minTapTarget, height: Theme.minTapTarget)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.interactive(), in: .circle)
            .accessibilityLabel(Text(menuOpen ? tr("Menü schließen", "Close menu") : tr("Menü öffnen", "Open menu")))
        }
        .padding(.top, Theme.crossCenter.y + 30)
        .padding(.bottom, Theme.inset + 14)
        .padding(.leading, Theme.crossCenter.x + 7)
        .frame(width: menuWidth - 6, alignment: .leading)
        .frame(maxHeight: .infinity, alignment: .top)
    }

    private func count(_ m: MenuItem) -> Int? {
        let n = m == .drafts ? store.drafts.count : m == .evaluations ? store.submitted.count : 0
        return n > 0 ? n : nil
    }

    @ViewBuilder private var content: some View {
        ZStack {
            if let id = openSession, store.binding(for: id) != nil {
                NotesView(sessionID: id) { withAnimation(.smooth(duration: 0.3)) { openSession = nil } }
                    .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .move(edge: .trailing).combined(with: .opacity)))
            } else {
                page.id(item).transition(.opacity)
            }
        }
        .animation(.smooth(duration: 0.3), value: openSession)
        .animation(.smooth(duration: 0.2), value: item)
    }

    @ViewBuilder private var page: some View {
        switch item {
        case .new: NewSessionView { openSession = $0; item = .drafts }
        case .drafts: DraftsView { openSession = $0 }
        case .evaluations: EvaluationsView()
        case .settings: SettingsView()
        }
    }
}
