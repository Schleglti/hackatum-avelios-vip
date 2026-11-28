import Foundation

/// The scripted demo for the video: Emma Clarke, 28, migraine with aura (the team's second case).
/// Everything is known in advance; tapping an empty field types the prepared note. Two gaps are left
/// on purpose so the Oberarzt can catch them: the aura was asked but is not written down, and the red
/// flags were never asked.
enum Demo {
    /// The case file on the web application (cases/clarke.toml).
    static let caseID = "clarke"

    /// Prepared note text per field id, typed in when the field is tapped.
    static let notes: [String: LText] = [
        "leitsymptom": LText("Einseitiger pulsierender Kopfschmerz links seit heute Morgen", "One-sided throbbing headache on the left since this morning"),
        "beschwerden": LText("Beginn 7 Uhr nach dem Aufstehen, links temporal, pulsierend, 8/10, schlimmer bei Bewegung. Übelkeit, 1× erbrochen. Licht und Lärm unangenehm, sitzt im abgedunkelten Raum.",
                             "Started at 7 am after getting up, left temporal, throbbing, 8/10, worse with movement. Nausea, vomited once. Light and noise unbearable, sits in a darkened room."),
        "ks_lokalisation": LText("einseitig links, temporal", "one-sided, left temporal"),
        "ks_charakter": LText("pulsierend, hämmernd", "throbbing, pounding"),
        "ks_dauer": LText("seit ca. 6 h, frühere Attacken bis 1 Tag", "about 6 h so far, earlier attacks up to a day"),
        "ks_tage": LText("4", "4"),
        "ks_begleit": LText("Übelkeit, Erbrechen, Photo- und Phonophobie", "Nausea, vomiting, photophobia and phonophobia"),
        "ks_akutmedikation": LText("Ibuprofen an ca. 15 Tagen/Monat seit 3 Monaten", "Ibuprofen on about 15 days a month for 3 months"),
        "vorerkrankungen": LText("Migräne seit der Jugend, sonst keine", "Migraine since her teens, nothing else"),
        "allergien": LText("keine bekannt", "none known"),
        "impfstatus": LText("vollständig, keine Reisen", "up to date, no travel"),
        "menstruation": LText("regelmäßig, Attacken oft vor der Periode", "regular, attacks often before her period"),
        "verhuetung": LText("kombinierte Pille seit 6 Jahren", "combined pill for 6 years"),
        "nikotin": LText("ca. 5 Zigaretten/Tag", "about 5 cigarettes a day"),
        "packungen": LText("0,25", "0.25"),
        "raucherjahre": LText("10", "10"),
        "alkohol": LText("gelegentlich am Wochenende", "occasionally at weekends"),
        "drogen": LText("keine", "none"),
        "familienanamnese": LText("Mutter: Migräne", "Mother: migraine"),
        "taetigkeit": LText("Grafikdesignerin, viel Bildschirmarbeit, aktuell Projektstress", "Graphic designer, lots of screen work, project stress at the moment"),
        "familiaer": LText("lebt mit Partner", "lives with her partner"),
        "verdacht": LText("Migräne mit Aura", "Migraine with aura"),
        "dd": LText("Kopfschmerz bei Medikamentenübergebrauch, Spannungskopfschmerz", "Medication-overuse headache, tension-type headache"),
        "prozedere": LText("Antiemetikum, Triptan; Abdunkeln; Pille besprechen", "Antiemetic, triptan; dim the light; discuss the pill"),
    ]

    static let medication = Medication(wirkstoff: "Ibuprofen", dosis: "400 mg", schema: tr("b. Bed.", "prn"), darreichung: tr("Tbl.", "tab"), seit: tr("3 Mon.", "3 mo"))

    /// Only the parts her case uses.
    static let parts: Set<String> = ["kopf", "aktuell", "ks", "ks_redflags", "eigen", "medikamente", "gyn", "noxen", "familie", "sozial", "diagnose"]

    static func makeSession() -> NoteSession {
        // Only the parts her case uses.
        var s = NoteSession(patientLabel: "Emma Clarke, 28", templateIDs: ["de-anamnese"], problem: .migraine, parts: parts)
        s.isDemo = true
        s.values = [
            "name": "Emma Clarke",
            "alter": "28",
            "geschlecht": tr("weiblich", "female"),
            "einweisung": tr("Hausarztpraxis, gleicher Tag", "GP practice, same day"),
            "hausarzt": tr("Dr. Lehmann", "Dr Lehmann"),
        ]
        s.questions = []
        return s
    }

    /// The questions asked in the demo, played one by one with "Frage hinzufügen".
    static var script: [AskedQuestion] {
        [
            AskedQuestion(question: tr("Was führt Sie heute zu uns?", "What brings you in today?"),
                          answer: tr("Kann das Licht bitte aus? … Mein Kopf platzt, links.", "Could we keep the light off? … My head is splitting, on the left.")),
            AskedQuestion(question: tr("Ist vor den Kopfschmerzen etwas passiert?", "Did anything happen before the headache?"),
                          answer: tr("So flackernde Zickzacklinien, vielleicht zwanzig Minuten. Dann kam der Schmerz.", "Flickering zigzag lines, maybe twenty minutes. Then the pain came.")),
            AskedQuestion(question: tr("Nehmen Sie Medikamente?", "Do you take any medication?"),
                          answer: tr("Nur Ibuprofen. Ziemlich oft, ehrlich gesagt.", "Just ibuprofen. Quite often, to be honest.")),
            AskedQuestion(question: tr("Verhütung, die Pille?", "Contraception, the pill?"),
                          answer: tr("Ach, die Pille. Zählt das?", "Oh, the pill. Does that count?")),
            AskedQuestion(question: tr("Rauchen Sie?", "Do you smoke?"),
                          answer: tr("Ein paar am Tag. Fünf vielleicht.", "A few a day. Five maybe.")),
            AskedQuestion(question: tr("Das klingt beängstigend. Was macht Ihnen am meisten Sorgen?", "That sounds frightening. What worries you most?"),
                          answer: tr("Dass es ein Schlaganfall ist.", "That it's a stroke.")),
        ]
    }
}
