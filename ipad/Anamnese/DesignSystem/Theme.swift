import SwiftUI
import UIKit

/// iDrive's rules (Liquid Glass only for controls; content on solid surfaces) in a clinical-academic
/// look: serif display headings, navy ink, royal-blue actions, light blue-tinted cards with a hairline.
nonisolated enum Theme {
    static let cornerRadius = 22.0
    static let spacing = 16.0
    static let minTapTarget = 44.0

    // The website's palette (web/site/site.css): mostly white, navy ink, the site blue for actions.
    static let med = Color.accentColor                    // site blue #2A5BFF (dark: #8AA4F0)
    static let ink = dynamic(light: (11, 20, 48), dark: (236, 241, 250))        // --ink #0b1430
    static let ink2 = dynamic(light: (107, 115, 133), dark: (160, 170, 190))    // --ink2 #6b7385
    static let card = dynamic(light: (250, 251, 252), dark: (24, 31, 48))      // --bg2 #fafbfc
    static let panel = dynamic(light: (244, 245, 247), dark: (33, 42, 63))     // --panel #f4f5f7
    static let field = dynamic(light: (255, 255, 255), dark: (33, 42, 63))
    static let hairline = dynamic(light: (231, 233, 238), dark: (52, 64, 92))  // --hair #e7e9ee
    static let track = dynamic(light: (238, 240, 244), dark: (52, 64, 92))     // bar track #eef0f4
    static let page = dynamic(light: (255, 255, 255), dark: (13, 18, 31))      // white page
    static let redFlag = dynamic(light: (166, 44, 192), dark: (214, 120, 235))  // --crit #a62cc0
    static let crit = redFlag
    static let partial = dynamic(light: (178, 106, 0), dark: (240, 170, 70))    // --warn #b26a00
    static let done = dynamic(light: (18, 146, 90), dark: (80, 200, 140))       // --ok #12925a
    static let neutral = dynamic(light: (160, 167, 182), dark: (120, 130, 150)) // --neutral #a0a7b6

    /// The frame: where the cross sits, how wide the menu is, how far the frame is from the edge.
    static let crossCenter = CGPoint(x: 30, y: 52)
    static let crossArm = 15.0
    static let inset = 18.0
    static let corner = 22.0
    static let menuOpen = 264.0
    static let menuClosed = 92.0  // item highlight is 48 pt; 7 pt each side between the two lines

    private static func dynamic(light: (Int, Int, Int), dark: (Int, Int, Int)) -> Color {
        Color(uiColor: UIColor { t in
            let c = t.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat(c.0) / 255, green: CGFloat(c.1) / 255, blue: CGFloat(c.2) / 255, alpha: 1)
        })
    }
}

extension Font {
    /// Serif display type for titles (New York), scaling with Dynamic Type.
    static func display(_ style: Font.TextStyle) -> Font { .system(style, design: .serif, weight: .semibold) }
}

struct CardStyle: ViewModifier {
    @ScaledMetric(relativeTo: .body) private var padding = 18.0
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: .rect(cornerRadius: Theme.cornerRadius))
            .overlay(RoundedRectangle(cornerRadius: Theme.cornerRadius).strokeBorder(Theme.hairline, lineWidth: 1))
    }
}

extension View {
    func cardStyle() -> some View { modifier(CardStyle()) }
    /// A text input on a card: white well with a hairline.
    func fieldStyle() -> some View {
        padding(10)
            .background(Theme.field, in: .rect(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Theme.hairline, lineWidth: 1))
    }
}

/// A page title in the display serif, with an optional small line under it.
struct PageTitle: View {
    let title: String
    var subtitle: String? = nil
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.display(.largeTitle)).foregroundStyle(Theme.ink)
            if let subtitle { Text(subtitle).font(.subheadline).foregroundStyle(.secondary) }
        }
    }
}

/// An SF Symbol in a filled blue rounded square.
struct IconBadge: View {
    let symbol: String
    var size = 40.0
    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size * 0.45, weight: .semibold))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(Theme.med.gradient, in: .rect(cornerRadius: size * 0.28))
            .accessibilityHidden(true)
    }
}

/// A big serif number with a label, like a stat tile.
struct StatTile: View {
    let symbol: String
    let value: String
    let label: String
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: symbol).font(.title3).foregroundStyle(Theme.med)
            Text(value).font(.display(.largeTitle)).foregroundStyle(Theme.ink).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
            Text(label).font(.footnote.weight(.medium)).foregroundStyle(.secondary).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 18)
        .background(Theme.field, in: .rect(cornerRadius: Theme.cornerRadius))
        .overlay(RoundedRectangle(cornerRadius: Theme.cornerRadius).strokeBorder(Theme.hairline, lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}

/// A small rounded tag.
struct Tag: View {
    let text: String
    var body: some View {
        Text(text).font(.caption.weight(.medium)).foregroundStyle(Theme.med)
            .lineLimit(1).fixedSize()
            .padding(.horizontal, 10).padding(.vertical, 4)
            .background(Theme.med.opacity(0.1), in: .capsule)
            .overlay(Capsule().strokeBorder(Theme.med.opacity(0.25), lineWidth: 1))
    }
}

/// The medical cross: a plus with rounded arm ends.
nonisolated struct MedCross: Shape {
    func path(in rect: CGRect) -> Path {
        let t = min(rect.width, rect.height) * 0.36
        let r = t * 0.28
        var p = Path()
        p.addRoundedRect(in: CGRect(x: rect.midX - t / 2, y: rect.minY, width: t, height: rect.height), cornerSize: CGSize(width: r, height: r))
        p.addRoundedRect(in: CGRect(x: rect.minX, y: rect.midY - t / 2, width: rect.width, height: t), cornerSize: CGSize(width: r, height: r))
        return p
    }
}

/// One continuous line leaves the cross's bottom arm, runs down the page, along the foot, up the right
/// edge and back along the top into the cross's right arm: a frame with no loose ends. The menu's border
/// joins it at the top and the bottom with soft corners. `menuWidth` animates.
nonisolated struct MedFrameLines: Shape {
    var menuWidth: CGFloat
    var animatableData: CGFloat {
        get { menuWidth }
        set { menuWidth = newValue }
    }

    func path(in rect: CGRect) -> Path {
        let c = Theme.crossCenter, gap = Theme.crossArm + 6, r = Theme.corner
        let left = c.x, top = c.y, right = rect.maxX - Theme.inset, bottom = rect.maxY - Theme.inset
        var p = Path()
        p.move(to: CGPoint(x: left, y: top + gap))
        p.addLine(to: CGPoint(x: left, y: bottom - r))
        p.addQuadCurve(to: CGPoint(x: left + r, y: bottom), control: CGPoint(x: left, y: bottom))
        p.addLine(to: CGPoint(x: right - r, y: bottom))
        p.addQuadCurve(to: CGPoint(x: right, y: bottom - r), control: CGPoint(x: right, y: bottom))
        p.addLine(to: CGPoint(x: right, y: top + r))
        p.addQuadCurve(to: CGPoint(x: right - r, y: top), control: CGPoint(x: right, y: top))
        p.addLine(to: CGPoint(x: left + gap, y: top))
        // The menu's border: branches off the top line and lands on the bottom line.
        let x = menuWidth, s = 14.0
        p.move(to: CGPoint(x: x - s, y: top))
        p.addQuadCurve(to: CGPoint(x: x, y: top + s), control: CGPoint(x: x, y: top))
        p.addLine(to: CGPoint(x: x, y: bottom - s))
        p.addQuadCurve(to: CGPoint(x: x + s, y: bottom), control: CGPoint(x: x, y: bottom))
        return p
    }
}

/// A completeness ring for a section.
struct ProgressRing: View {
    let value: Double
    var size = 18.0
    var body: some View {
        ZStack {
            Circle().stroke(Theme.hairline, lineWidth: 3)
            Circle().trim(from: 0, to: value).stroke(value >= 1 ? Theme.done : Theme.med, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: size, height: size)
        .accessibilityLabel(Text(tr("\(Int(value * 100)) Prozent ausgefüllt", "\(Int(value * 100)) percent filled in")))
    }
}
