using System;
using System.Globalization;
using System.Speech.Recognition;

class Program {
    static void Main(string[] args) {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        try {
            SpeechRecognitionEngine recognizer = null;

            // Check installed recognizers and pick en-GB or en-US
            foreach (var rec in SpeechRecognitionEngine.InstalledRecognizers()) {
                if (rec.Culture.Name.Equals("en-GB", StringComparison.OrdinalIgnoreCase)) {
                    recognizer = new SpeechRecognitionEngine(rec);
                    break;
                }
            }
            if (recognizer == null) {
                recognizer = new SpeechRecognitionEngine();
            }

            using (recognizer) {
                recognizer.SetInputToDefaultAudioDevice();

                // 1. General Dictation Grammar
                var dictation = new DictationGrammar();
                dictation.Name = "GeneralDictation";
                recognizer.LoadGrammar(dictation);

                // 2. Vocabulary Boost for modern keywords
                try {
                    var customChoices = new Choices(new string[] {
                        "scroll", "scrolling", "reels", "reel", "instagram", "phone", "dopamine",
                        "study", "react", "code", "coding", "project", "focus", "session", "schedule",
                        "lazy", "procrastinating", "procrastination", "wasted", "loser", "tired",
                        "breakup", "girlfriend", "mother", "mom", "discipline", "distraction", "distracted",
                        "today", "tomorrow", "yesterday", "minute", "minutes", "hour", "hours",
                        "zenith", "zeincy", "habit", "objective", "task", "workout", "gym"
                    });
                    var builder = new GrammarBuilder(customChoices);
                    var customGrammar = new Grammar(builder);
                    customGrammar.Name = "FocusKeywords";
                    recognizer.LoadGrammar(customGrammar);
                } catch {
                    // Ignore
                }

                recognizer.SpeechRecognized += (s, e) => {
                    if (e.Result != null && !string.IsNullOrWhiteSpace(e.Result.Text)) {
                        // Filter out low-confidence breathing/noise
                        if (e.Result.Confidence >= 0.22f) {
                            Console.WriteLine("SPEECH:" + e.Result.Text);
                        }
                    }
                };

                recognizer.RecognizeAsync(RecognizeMode.Multiple);
                Console.WriteLine("READY");
                Console.ReadLine();
                recognizer.RecognizeAsyncCancel();
            }
        } catch (Exception ex) {
            Console.WriteLine("ERROR:" + ex.Message);
        }
    }
}
