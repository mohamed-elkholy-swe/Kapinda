package com.deliveryapp.order;
import com.deliveryapp.restaurant.ProductOption;
import java.util.*;

public final class ProductConfiguration {
  private ProductConfiguration() {}
  public record Priced(int extra, String summary, Integer sizePrice, String ar, String en) {
    public String storedOptions() {
      return summary.isEmpty() ? "" : new OrderOptions(summary, ar, en).encode();
    }
  }
  public static Priced price(List<ProductOption> options, List<ProductSelection> selections) {
    var catalog = options == null ? List.<ProductOption>of() : options;
    var input = selections == null ? List.<ProductSelection>of() : selections;
    if (input.size() > 20) throw new IllegalArgumentException("Too many selections");
    Map<String, ProductSelection> selected = new HashMap<>();
    for (var s : input) if (s == null || s.optionId() == null || selected.put(s.optionId(), s) != null
        || catalog.stream().noneMatch(o -> o.id().equals(s.optionId()))) throw new IllegalArgumentException("Unknown or duplicate product option / اختيار غير صالح");
    int extra = 0;
    Integer sizePrice = null;
    List<String> summary = new ArrayList<>(), ar = new ArrayList<>(), en = new ArrayList<>();
    for (var option : catalog) {
      var s = selected.get(option.id());
      var choices = s == null || s.choiceIds() == null ? List.<String>of() : s.choiceIds();
      var text = s == null || s.text() == null ? "" : s.text().strip();
      if (option.type().equals("text")) {
        if (!choices.isEmpty() || text.length() > 300 || (option.required() && text.isEmpty())) throw new IllegalArgumentException("Complete product text option / أكمل الاختيار النصي");
        if (!text.isEmpty()) {
          summary.add(option.nameAr() + " / " + option.nameEn() + ": " + text);
          ar.add(option.nameAr() + ": " + text);
          en.add(option.nameEn() + ": " + text);
        }
      } else {
        int min = Math.max(option.required() ? 1 : 0, option.minChoices());
        if (!text.isEmpty() || new HashSet<>(choices).size() != choices.size() || choices.size() < min || choices.size() > option.maxChoices())
          throw new IllegalArgumentException("Select the required product choices / أكمل الاختيارات المطلوبة");
        List<String> labels = new ArrayList<>(), arabic = new ArrayList<>(), english = new ArrayList<>();
        for (String id : choices) {
          var choice = option.choices().stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow(() -> new IllegalArgumentException("Unknown product choice / قيمة غير صالحة"));
          if (option.type().equals("size")) sizePrice = choice.sizePrice();
          else extra = Math.addExact(extra, choice.priceDelta());
          arabic.add(choice.nameAr());
          english.add(choice.nameEn());
          labels.add(choice.nameAr() + " / " + choice.nameEn());
        }
        if (!labels.isEmpty()) {
          summary.add(option.nameAr() + " / " + option.nameEn() + ": " + String.join(", ", labels));
          ar.add(option.nameAr() + ": " + String.join("، ", arabic));
          en.add(option.nameEn() + ": " + String.join(", ", english));
        }
      }
    }
    return new Priced(extra, String.join(" · ", summary), sizePrice, String.join(" · ", ar), String.join(" · ", en));
  }
}
