import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.teavm.jso.JSExport;

public final class Regex {
    private Regex() {}

    @JSExport
    public static String matches(String regex, String flags, String input) {
        try {
            Matcher matcher = Pattern.compile(flags.isEmpty() ? regex : "(?" + flags + ")" + regex).matcher(input);
            StringBuilder result = new StringBuilder();
            for (int n = 0; n < 1000 && matcher.find(); ++n) {
                result.append(matcher.start()).append("  ").append(matcher.group()).append('\n');
                for (int i = 1; i <= matcher.groupCount(); ++i) {
                    result.append("  $").append(i).append(" = ").append(matcher.group(i)).append('\n');
                }
            }
            return result.length() == 0 ? "No matches" : result.toString();
        } catch (RuntimeException e) {
            return "Invalid pattern: " + e.getMessage();
        }
    }
}
