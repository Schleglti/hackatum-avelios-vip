import Foundation

/// The scripted demo for the video: Emma Clarke, 28, migraine with aura (the team's second case).
/// Everything is known in advance; tapping an empty field types the prepared note. Two gaps are left
/// on purpose so the Oberarzt can catch them: the aura was asked but is not written down, and the red
/// flags were never asked.
enum Demo {
    /// The case file on the web application (cases/clarke.toml).
    static let caseID = "clarke"

    /// Prepared note text per field id, typed in when the field is tapped.
    /// The write-up after the interview: only what the handwritten notes hold, written out a little. Nobody remembers
    /// more than their notes; the aura (asked, not noted) stays empty, so the evaluation finds it.
    static let notes: [String: LText] = [
        "leitsymptom": LText("Einseitiger Kopfschmerz links", "One-sided headache, left"),
        "beschwerden": LText("Seit heute Morgen. Lichtempfindlich, Übelkeit.", "Since this morning. Sensitive to light, nausea."),
        "ks_lokalisation": LText("einseitig links", "one-sided, left"),
        "ks_begleit": LText("Lichtempfindlichkeit, Übelkeit", "Light sensitivity, nausea"),
        "ks_akutmedikation": LText("Ibuprofen", "Ibuprofen"),
        "verhuetung": LText("Pille (!)", "The pill (!)"),
        "nikotin": LText("5 Zigaretten/Tag", "5 cigarettes/day"),
        "verdacht": LText("Migräne", "Migraine"),
    ]

    static let medication = Medication(wirkstoff: "Ibuprofen", dosis: "", schema: "", darreichung: "", seit: "")   // the notes say only "Ibuprofen"

    /// Only the parts her case uses.
    static let parts: Set<String> = ["kopf", "aktuell", "ks", "ks_redflags", "eigen", "medikamente", "gyn", "noxen", "familie", "sozial", "diagnose"]

    static func makeSession() -> NoteSession {
        // Only the parts her case uses.
        var s = NoteSession(patientLabel: "Emma Clarke, 28", templateIDs: ["de-anamnese"], problem: .headache, parts: parts)
        s.isDemo = true
        s.values = [
            "name": "Emma Clarke",
            "alter": "28",
            "geschlecht": tr("weiblich", "female"),
            "einweisung": tr("Hausarztpraxis, gleicher Tag", "GP practice, same day"),
            "hausarzt": tr("Dr. Lehmann", "Dr Lehmann"),
        ]
        return s
    }

    /// What the student noted per prewritten question, word for word from a real handwritten page
    /// (Downloads/Untitled Notebook.pdf). The second answer is left empty on purpose: the aura was asked, but not written.
    static let answers = ["one-sided headache", "", "light sensitive", "nausea", "Ibuprofen", "5 cigarettes/day", "contraception!"]
    /// The evaluation the demo shows after Submit: the same as on the website (web/hud/data/coach_migraine.json).
    static var evaluation: Evaluation {
        var e = Evaluation()
        e.score = 84
        e.verdict = tr("Mit Korrekturen", "With corrections")
        e.diagnosis = .init(expected: tr("Migräne mit Aura", "Migraine with aura"), named: true,
                            comment: tr("Richtig erkannt. Pille + Aura = WHO MEC 4: die Pille muss abgesetzt werden.", "Right diagnosis. Pill + aura is WHO MEC 4: the pill has to stop."))
        e.follow_up = [
            .init(question: tr("Hatten Sie während der Zickzacklinien Schwäche, Taubheit oder Sprachstörungen?", "During the zigzag lines, did you notice weakness, numbness or trouble speaking?"),
                  why: tr("Motorische oder Sprachsymptome sprechen für TIA/Schlaganfall, nicht für eine typische Aura.", "Motor or speech symptoms point to a TIA or stroke, not a typical aura."), source: "SNNOOP10"),
            .init(question: tr("Kam der Kopfschmerz plötzlich, innerhalb einer Minute auf voller Stärke?", "Did it start suddenly, at full strength within a minute?"),
                  why: tr("Donnerschlagkopfschmerz braucht sofort Bildgebung (Subarachnoidalblutung).", "Thunderclap onset needs urgent imaging (subarachnoid haemorrhage)."), source: "SNNOOP10"),
            .init(question: tr("An wie vielen Tagen im Monat nehmen Sie Ibuprofen?", "On how many days a month do you take ibuprofen?"),
                  why: tr("≥ 15 Tage/Monat über 3 Monate: Kopfschmerz bei Medikamentenübergebrauch.", "15 or more days a month for 3 months: medication-overuse headache."), source: "ICHD-3 8.2"),
            .init(question: tr("Wie stark ist es gerade, von 0 bis 10?", "On a scale of 0 to 10, how bad is it right now?"),
                  why: tr("Verankert die Schwere und den Therapieerfolg.", "Anchors severity and the response to treatment."), source: "Calgary–Cambridge"),
        ]
        e.plan_gaps = [.init(ask: tr("Kombinierte Pille absetzen (Aura + Pille = WHO MEC 4)", "Stop the combined pill (aura + pill = WHO MEC 4)"), cite: "WHO MEC, 5th ed.")]
        e.teaching_point = tr("Aura immer aufschreiben: Sie ändert Diagnose und Therapie. Migräne mit Aura + kombinierte Pille ist kontraindiziert, Rauchen erhöht das Schlaganfallrisiko weiter.",
                              "Always write the aura down: it changes the diagnosis and the treatment. Migraine with aura plus the combined pill is contraindicated; smoking adds to the stroke risk.")
        e.scorecard = Scorecard(score: 84, critical: 2, bars: [
            .init(id: "look", label: tr("Aufmerksamkeit", "Attentiveness"), value: 100, missing: [], critical: []),
            .init(id: "ask", label: tr("Fragen", "Questioning"), value: 64, missing: [tr("Red Flags", "Red flags"), tr("Schmerzskala", "Pain score"), tr("Frühere Attacken", "Earlier attacks"), tr("Allergien", "Allergies")], critical: [tr("Red Flags", "Red flags")]),
            .init(id: "write", label: tr("Dokumentation", "Documentation"), value: 83, missing: ["Aura"], critical: ["Aura"]),
            .init(id: "ahead", label: tr("Vorausdenken", "Foresight"), value: 75, missing: [tr("Plan: Pille absetzen", "Plan: stop the pill"), tr("Ibuprofen-Tage", "Ibuprofen days")], critical: []),
            .init(id: "fear", label: tr("Empathie", "Empathy"), value: 100, missing: [], critical: []),
        ], answers: [], red_flags_open: [])
        e.received = .now
        return e
    }

    /// The student's own conclusion under the questions.
    static let extra = "→ Migraine"
    /// The real handwriting for each note, cut line by line from that page (Assets: Handwriting/).
    static let ink: [String: String] = [
        "one-sided headache": "hw_complaint", "light sensitive": "hw_light", "nausea": "hw_nausea", "Ibuprofen": "hw_ibuprofen",
        "5 cigarettes/day": "hw_cigarettes", "contraception!": "hw_contraception", "→ Migraine": "hw_migraine",
    ]
}
