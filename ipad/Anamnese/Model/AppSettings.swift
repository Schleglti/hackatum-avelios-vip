import Foundation
import Observation

/// App-wide settings. `language` switches the interface between German and English; the
/// templates keep their own language (the German Anamnesebogen stays German).
@Observable
final class AppSettings {
    static let shared = AppSettings()

    var language = UserDefaults.standard.string(forKey: "uiLanguage") ?? (Locale.current.language.languageCode?.identifier == "en" ? "en" : "de") {
        didSet { UserDefaults.standard.set(language, forKey: "uiLanguage") }
    }

    var isGerman: Bool { language == "de" }
    var locale: Locale { Locale(identifier: isGerman ? "de_DE" : "en_GB") }
    /// Locale for speech recognition and handwriting.
    var speechLocale: String { isGerman ? "de-DE" : "en-GB" }
}

/// Interface text in the chosen language. Reading `AppSettings.shared.language` inside a view's
/// body makes SwiftUI redraw that view when the language changes.
func tr(_ de: String, _ en: String) -> String {
    AppSettings.shared.isGerman ? de : en
}
