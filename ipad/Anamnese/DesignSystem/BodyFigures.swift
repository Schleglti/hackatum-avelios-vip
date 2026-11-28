import SwiftUI

/// Our own body figures, drawn in code (no third-party artwork): front, back, thorax ventral/dorsal and the
/// abdomen with its quadrant lines, laid out like the paper Anamnesebogen. All shapes use coordinates from
/// 0…1 of their frame, so the pen marks on top keep their place at any size with the same aspect ratio.
enum BodyFigure: String, CaseIterable, Identifiable, Codable {
    case front, back, thoraxVentral, thoraxDorsal, abdomen
    var id: Self { self }
    var label: String {
        switch self {
        case .front: tr("Vorne", "Front")
        case .back: tr("Hinten", "Back")
        case .thoraxVentral: tr("Thorax ventral", "Chest front")
        case .thoraxDorsal: tr("Thorax dorsal", "Chest back")
        case .abdomen: tr("Abdomen", "Abdomen")
        }
    }
    /// Width ÷ height of the drawing.
    var aspect: CGFloat {
        switch self {
        case .front, .back: 0.46
        case .thoraxVentral, .thoraxDorsal: 1.6
        case .abdomen: 1.15
        }
    }
    var drawingKey: String { "body-\(rawValue)" }
}

// MARK: - Path helpers

nonisolated private extension Path {
    /// A smooth curve through the points (Catmull-Rom as cubic Béziers).
    mutating func smooth(_ pts: [CGPoint], closed: Bool) {
        guard pts.count > 2 else { return }
        let n = pts.count
        func p(_ i: Int) -> CGPoint { closed ? pts[(i + n) % n] : pts[min(max(i, 0), n - 1)] }
        move(to: pts[0])
        for i in 0..<(closed ? n : n - 1) {
            let p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2)
            let c1 = CGPoint(x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6)
            let c2 = CGPoint(x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6)
            addCurve(to: p2, control1: c1, control2: c2)
        }
        if closed { closeSubpath() }
    }
}

nonisolated private func scaled(_ pts: [(CGFloat, CGFloat)], _ r: CGRect) -> [CGPoint] {
    pts.map { CGPoint(x: r.minX + $0.0 * r.width, y: r.minY + $0.1 * r.height) }
}

/// The right half of a body outline (x from the centre line 0.5 outwards), top to bottom; mirrored for the left.
nonisolated private let halfBody: [(CGFloat, CGFloat)] = [
    (0.535, 0.130), (0.545, 0.165),                 // neck
    (0.660, 0.190), (0.735, 0.215),                 // shoulder
    (0.775, 0.300), (0.800, 0.410), (0.830, 0.500), // upper and lower arm, outside
    (0.850, 0.545), (0.830, 0.575), (0.790, 0.560), // hand
    (0.760, 0.500), (0.725, 0.410), (0.700, 0.310), // arm, inside
    (0.665, 0.265),                                 // armpit
    (0.650, 0.340), (0.635, 0.430),                 // flank, waist
    (0.665, 0.500),                                 // hip
    (0.650, 0.620), (0.620, 0.780), (0.610, 0.930), // leg, outside
    (0.625, 0.975), (0.565, 0.985),                 // foot
    (0.555, 0.935), (0.550, 0.780), (0.535, 0.610), // leg, inside
    (0.500, 0.535),                                 // crotch
]

nonisolated private func mirrored(_ pts: [(CGFloat, CGFloat)]) -> [(CGFloat, CGFloat)] { pts.map { (1 - $0.0, $0.1) } }

/// Whole body, front or back.
nonisolated struct BodyOutline: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let right = halfBody
        let left = mirrored(halfBody.dropLast()).reversed()
        p.smooth(scaled(right + Array(left), r), closed: true)
        p.addEllipse(in: CGRect(x: r.minX + 0.425 * r.width, y: r.minY + 0.005 * r.height, width: 0.15 * r.width, height: 0.125 * r.height))
        return p
    }
}

/// Front landmarks: clavicles, nipples, navel, knees.
nonisolated struct BodyFrontDetails: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        for side in [1.0, -1.0] {
            let x = { (v: CGFloat) in 0.5 + side * (v - 0.5) }
            p.smooth(scaled([(x(0.52), 0.185), (x(0.6), 0.192), (x(0.68), 0.2)], r), closed: false)
            p.addEllipse(in: CGRect(x: r.minX + x(0.585) * r.width - 2.5, y: r.minY + 0.27 * r.height - 2.5, width: 5, height: 5))
            p.smooth(scaled([(x(0.565), 0.76), (x(0.6), 0.77), (x(0.625), 0.76)], r), closed: false)
        }
        p.addEllipse(in: CGRect(x: r.minX + 0.5 * r.width - 2.5, y: r.minY + 0.41 * r.height - 2.5, width: 5, height: 5))
        return p
    }
}

/// Back landmarks: spine, shoulder blades, gluteal fold.
nonisolated struct BodyBackDetails: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.midX, y: r.minY + 0.17 * r.height))
        p.addLine(to: CGPoint(x: r.midX, y: r.minY + 0.47 * r.height))
        for side in [1.0, -1.0] {
            let x = { (v: CGFloat) in 0.5 + side * (v - 0.5) }
            p.smooth(scaled([(x(0.56), 0.21), (x(0.64), 0.215), (x(0.63), 0.29), (x(0.57), 0.3)], r), closed: false)
            p.smooth(scaled([(x(0.505), 0.5), (x(0.57), 0.525), (x(0.64), 0.505)], r), closed: false)
        }
        return p
    }
}

/// Upper torso (thorax view): shoulders to the lower ribs.
nonisolated struct TorsoOutline: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.smooth(scaled([(0.44, 0.0), (0.42, 0.1), (0.25, 0.17), (0.11, 0.26), (0.08, 0.5), (0.1, 1.0),
                         (0.9, 1.0), (0.92, 0.5), (0.89, 0.26), (0.75, 0.17), (0.58, 0.1), (0.56, 0.0)], r), closed: false)
        return p
    }
}

/// Two lungs with their lobes and the trachea; `ventral` adds the heart notch on the left lung.
nonisolated struct Lungs: Shape {
    var ventral: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        // Right lung (viewer's left when ventral).
        let right: [(CGFloat, CGFloat)] = [(0.44, 0.22), (0.38, 0.3), (0.32, 0.55), (0.3, 0.85), (0.36, 0.93), (0.45, 0.88), (0.47, 0.6), (0.47, 0.3)]
        var left: [(CGFloat, CGFloat)] = [(0.56, 0.22), (0.53, 0.3), (0.53, 0.6), (0.55, 0.88), (0.64, 0.93), (0.7, 0.85), (0.68, 0.55), (0.62, 0.3)]
        if ventral { left = [(0.56, 0.22), (0.53, 0.3), (0.54, 0.55), (0.59, 0.66), (0.57, 0.8), (0.6, 0.92), (0.7, 0.88), (0.69, 0.55), (0.62, 0.3)] }
        let a = ventral ? right : mirrored(left).reversed()
        let b = ventral ? left : mirrored(right).reversed()
        p.smooth(scaled(a, r), closed: true)
        p.smooth(scaled(b, r), closed: true)
        return p
    }
}

nonisolated struct LungFissures: Shape {
    var ventral: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        let x = { (v: CGFloat) in ventral ? v : 1 - v }
        p.smooth(scaled([(x(0.465), 0.42), (x(0.4), 0.6), (x(0.33), 0.82)], r), closed: false)  // oblique, right
        if ventral { p.smooth(scaled([(x(0.33), 0.6), (x(0.4), 0.58), (x(0.465), 0.56)], r), closed: false) } // horizontal, right
        p.smooth(scaled([(x(0.54), 0.4), (x(0.6), 0.6), (x(0.67), 0.8)], r), closed: false)    // oblique, left
        return p
    }
}

nonisolated struct Trachea: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.addRoundedRect(in: CGRect(x: r.minX + 0.48 * r.width, y: r.minY, width: 0.04 * r.width, height: 0.27 * r.height), cornerSize: CGSize(width: 3, height: 3))
        p.smooth(scaled([(0.49, 0.26), (0.47, 0.31), (0.45, 0.34)], r), closed: false)
        p.smooth(scaled([(0.51, 0.26), (0.53, 0.31), (0.55, 0.34)], r), closed: false)
        return p
    }
}

/// Abdomen from the lower ribs to the groin.
nonisolated struct AbdomenOutline: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.smooth(scaled([(0.18, 0.0), (0.2, 0.3), (0.22, 0.55), (0.18, 0.78), (0.3, 0.92), (0.45, 1.0)], r), closed: false)
        p.smooth(scaled([(0.82, 0.0), (0.8, 0.3), (0.78, 0.55), (0.82, 0.78), (0.7, 0.92), (0.55, 1.0)], r), closed: false)
        // Costal arches.
        p.smooth(scaled([(0.2, 0.12), (0.35, 0.2), (0.5, 0.08)], r), closed: false)
        p.smooth(scaled([(0.8, 0.12), (0.65, 0.2), (0.5, 0.08)], r), closed: false)
        // Inguinal folds.
        p.smooth(scaled([(0.24, 0.72), (0.35, 0.85), (0.45, 0.97)], r), closed: false)
        p.smooth(scaled([(0.76, 0.72), (0.65, 0.85), (0.55, 0.97)], r), closed: false)
        p.addEllipse(in: CGRect(x: r.midX - 3, y: r.minY + 0.5 * r.height - 3, width: 6, height: 6))
        return p
    }
}

nonisolated struct QuadrantLines: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.midX, y: r.minY + 0.06 * r.height))
        p.addLine(to: CGPoint(x: r.midX, y: r.maxY - 0.04 * r.height))
        p.move(to: CGPoint(x: r.minX + 0.2 * r.width, y: r.minY + 0.5 * r.height))
        p.addLine(to: CGPoint(x: r.maxX - 0.2 * r.width, y: r.minY + 0.5 * r.height))
        return p
    }
}

nonisolated struct Spine: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.midX, y: r.minY + 0.08 * r.height))
        p.addLine(to: CGPoint(x: r.midX, y: r.maxY))
        return p
    }
}

// MARK: - The figure

/// One figure on paper, in the clinical palette: skin, outline, lungs, quadrant lines.
struct BodyFigureView: View {
    let figure: BodyFigure
    private let skin = Color(red: 0.96, green: 0.89, blue: 0.83)
    private let line = Color(red: 0.55, green: 0.42, blue: 0.36)
    private let lung = Color(red: 0.98, green: 0.78, blue: 0.80)
    private let airway = Color(red: 0.78, green: 0.88, blue: 0.95)

    var body: some View {
        ZStack {
            switch figure {
            case .front, .back:
                BodyOutline().fill(skin)
                BodyOutline().stroke(line, lineWidth: 1.4)
                if figure == .front { BodyFrontDetails().stroke(line.opacity(0.6), lineWidth: 1) }
                else { BodyBackDetails().stroke(line.opacity(0.6), lineWidth: 1) }
            case .thoraxVentral, .thoraxDorsal:
                let ventral = figure == .thoraxVentral
                TorsoOutline().fill(skin)
                TorsoOutline().stroke(line, lineWidth: 1.4)
                Lungs(ventral: ventral).fill(lung.opacity(0.85))
                Lungs(ventral: ventral).stroke(line.opacity(0.7), lineWidth: 1)
                LungFissures(ventral: ventral).stroke(line.opacity(0.45), lineWidth: 1)
                Trachea().fill(airway)
                Trachea().stroke(line.opacity(0.6), lineWidth: 1)
                if !ventral { Spine().stroke(line.opacity(0.4), style: StrokeStyle(lineWidth: 1, dash: [4, 4])) }
                Text(ventral ? tr("VENTRAL", "FRONT") : tr("DORSAL", "BACK"))
                    .font(.caption2.weight(.bold)).foregroundStyle(line.opacity(0.7))
                    .padding(6).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            case .abdomen:
                AbdomenOutline().stroke(line, lineWidth: 1.4)
                QuadrantLines().stroke(Theme.med.opacity(0.8), style: StrokeStyle(lineWidth: 1.5, dash: [7, 6]))
            }
        }
        .aspectRatio(figure.aspect, contentMode: .fit)
        .clipped()  // the smooth outlines may bow a little past their box
        .accessibilityElement()
        .accessibilityLabel(Text(figure.label))
    }
}
