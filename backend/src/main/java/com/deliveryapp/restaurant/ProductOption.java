package com.deliveryapp.restaurant;

import java.util.*;

/** Stable IDs are submitted by customers; labels/prices are always resolved server-side. */
public record ProductOption(String id, String nameAr, String nameEn, String type, boolean required,
    Integer minChoices, int maxChoices, List<Choice> choices) {
  public record Choice(String id, String nameAr, String nameEn, Integer priceDelta, Integer sizePrice) {
    public Choice(String id, String nameAr, String nameEn, int priceDelta) {
      this(id, nameAr, nameEn, priceDelta, null);
    }

    public Integer priceDelta() {
      return priceDelta == null ? 0 : priceDelta;
    }
  }

  public Integer minChoices() {
    return minChoices == null ? 0 : minChoices;
  }

  public static List<ProductOption> validate(List<ProductOption> options) {
    if (options == null) return List.of();
    if (options.size() > 20) throw new IllegalArgumentException("Maximum 20 product options / بحد أقصى ٢٠ اختيار");
    Set<String> ids = new HashSet<>();
    boolean hasSize = false;
    for (var option : options) {
      if (option == null || !validId(option.id()) || !ids.add(option.id()) || !label(option.nameAr()) || !label(option.nameEn()))
        throw new IllegalArgumentException("Each option needs a unique ID and Arabic/English names / كل اختيار يحتاج اسم عربي وإنجليزي");
      if (!Set.of("single", "multiple", "text", "size").contains(option.type() == null ? "" : option.type()))
        throw new IllegalArgumentException("Invalid option type");
      boolean size = "size".equals(option.type());
      if (size && (hasSize || option.maxChoices() != 1))
        throw new IllegalArgumentException("Use one item-price group with a single selection.");
      hasSize |= size;
      var choices = option.choices() == null ? List.<Choice>of() : option.choices();
      if (option.type().equals("text")) {
        if (!choices.isEmpty() || option.minChoices() != 0 || option.maxChoices() != 0) throw new IllegalArgumentException("Text options cannot contain choices");
      } else {
        if (choices.isEmpty() || choices.size() > 30 || (option.type().equals("multiple") && option.minChoices == null)
            || option.minChoices() < 0 || option.maxChoices() < 1
            || option.minChoices() > option.maxChoices() || option.maxChoices() > choices.size()
            || (option.type().equals("single") && option.maxChoices() != 1)) throw new IllegalArgumentException("Invalid option selection limits / حدود الاختيار غير صحيحة");
        Set<String> choiceIds = new HashSet<>();
        for (var choice : choices) if (choice == null || !validId(choice.id()) || !choiceIds.add(choice.id())
            || !label(choice.nameAr()) || !label(choice.nameEn()) || choice.priceDelta() < 0 || choice.priceDelta() > 100000
            || (size ? choice.sizePrice() == null || choice.sizePrice() < 1 || choice.sizePrice() > 100000 || choice.priceDelta() != 0
                     : choice.priceDelta == null || choice.sizePrice() != null))
          throw new IllegalArgumentException("Choices need unique IDs, bilingual names and a non-negative price / راجع أسماء وأسعار القيم");
      }
    }
    return options.stream().map(o -> new ProductOption(o.id(),o.nameAr().trim(),o.nameEn().trim(),o.type(),o.required(),o.minChoices(),o.maxChoices(),
      o.choices()==null?List.of():o.choices().stream().map(c->new Choice(c.id(),c.nameAr().trim(),c.nameEn().trim(),c.priceDelta(),c.sizePrice())).toList())).toList();
  }
  private static boolean validId(String id) {
    return id != null && id.matches("[a-zA-Z0-9_-]{1,80}");
  }
  private static boolean label(String value) {
    return value != null && !value.isBlank() && value.length() <= 100;
  }
}
