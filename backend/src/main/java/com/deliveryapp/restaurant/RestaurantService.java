package com.deliveryapp.restaurant;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
public class RestaurantService {
  @Transactional(readOnly = true)
  public List<RestaurantSummary> findPublicSummaries(String search) {
    return restaurantRepository.findPublicSummaries(search == null ? "" : search.trim().toLowerCase(Locale.ROOT));
  }

  private final RestaurantRepository restaurantRepository;
  private final MenuItemRepository menuItemRepository;
  private final RestaurantCategoryService categories;

  public RestaurantService(RestaurantRepository restaurantRepository, MenuItemRepository menuItemRepository, RestaurantCategoryService categories) {
    this.restaurantRepository = restaurantRepository;
    this.menuItemRepository = menuItemRepository;
    this.categories = categories;
  }

  @Transactional(readOnly = true)
  public List<Restaurant> findAll(String category, String search) {
    String normalizedCategory = RestaurantCategoryService.canonical(category);
    String normalizedSearch = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

    return restaurantRepository.findAll().stream()
      .sorted(Comparator.comparing(RestaurantEntity::getName))
      .filter(restaurant ->
        normalizedCategory.isBlank()
          || "all".equals(normalizedCategory)
          || RestaurantCategoryService.canonical(restaurant.getCategory()).equals(normalizedCategory)
          || java.util.Arrays.stream(restaurant.getAdditionalCategories()).anyMatch(normalizedCategory::equals)
      )
      .filter(restaurant ->
        normalizedSearch.isBlank()
          || restaurant.getName().toLowerCase(Locale.ROOT).contains(normalizedSearch)
          || restaurant.getMenu().stream().anyMatch(item -> item.getName().toLowerCase(Locale.ROOT).contains(normalizedSearch))
      )
      .map(this::toResponse)
      .toList();
  }

  @Transactional(readOnly = true)
  public Restaurant findById(String id) {
    return toResponse(findEntityById(id));
  }

  @Transactional(readOnly = true)
  public RestaurantEntity findEntityById(String id) {
    return restaurantRepository.findById(id)
      .orElseThrow(() -> new RestaurantNotFoundException(id));
  }

  @Transactional(readOnly = true)
  public MenuItemEntity findMenuItemEntity(String restaurantId, String menuItemId) {
    MenuItemEntity menuItem = menuItemRepository.findById(menuItemId)
      .orElseThrow(() -> new MenuItemNotFoundException(menuItemId));

    if (!menuItem.getRestaurant().getId().equals(restaurantId)) {
      throw new MenuItemNotFoundException(menuItemId);
    }

    return menuItem;
  }

  @Transactional
  public Restaurant create(SaveRestaurantRequest request) {
    String category = categories.requireId(request.category());
    RestaurantEntity entity = new RestaurantEntity(
      UUID.randomUUID().toString(), request.nameAr().trim(), category,
      "New", request.deliveryTime().trim(), request.minimumOrder(), category
    );
    if (request.additionalCategories() != null) {
      entity.setAdditionalCategories(request.additionalCategories().stream().map(categories::requireId)
        .filter(id -> !id.equals(category)).distinct().toArray(String[]::new));
    }
    updateDetails(entity, request);
    return toResponse(restaurantRepository.save(entity));
  }

  @Transactional
  public Restaurant update(String restaurantId, SaveRestaurantRequest request) {
    RestaurantEntity entity = findEntityById(restaurantId);
    String category = categories.requireId(request.category());
    entity.update(request.nameAr().trim(), category, request.deliveryTime().trim(), request.minimumOrder(), category);
    if (request.additionalCategories() != null) {
      entity.setAdditionalCategories(request.additionalCategories().stream().map(categories::requireId)
        .filter(id -> !id.equals(category)).distinct().toArray(String[]::new));
    }
    updateDetails(entity, request);
    return toResponse(entity);
  }

  @Transactional
  public MenuItem addMenuItem(String restaurantId, SaveMenuItemRequest request) {
    RestaurantEntity restaurant = findEntityById(restaurantId);
    return addMenuItem(restaurant, request, MenuCategoryCatalog.requireCategory(restaurant, request.category()));
  }

  @Transactional
  public List<MenuItem> addMenuItems(String restaurantId, List<BulkMenuItemRequest.Item> requests) {
    RestaurantEntity restaurant = restaurantRepository.findForUpdate(restaurantId)
      .orElseThrow(() -> new RestaurantNotFoundException(restaurantId));
    var items = requests.stream().map(request -> {
      String category = MenuCategoryCatalog.requireExistingBulkCategory(restaurant, request.category());
      var item = new MenuItemEntity(UUID.randomUUID().toString(), request.nameAr().trim(), "", request.price());
      item.setBilingualName(request.nameAr(), request.nameEn());
      item.setCategory(category);
      item.setPhotoUrl(request.photoUrl());
      return item;
    }).toList();
    items.forEach(restaurant::addMenuItem);
    return items.stream().map(this::menuResponse).toList();
  }

  private MenuItem addMenuItem(RestaurantEntity restaurant, SaveMenuItemRequest request, String category) {
    MenuItemEntity item = new MenuItemEntity(UUID.randomUUID().toString(), (request.nameAr() != null ? request.nameAr() : request.name()).trim(), (request.description() == null ? "" : request.description().trim()), request.price());
    if (request.photoUrl() != null) item.setPhotoUrl(request.photoUrl().trim());
    if (category != null) item.setCategory(category);
    item.setOptions(request.options());
    if (request.nameAr() != null && request.nameEn() != null) item.setBilingualName(request.nameAr(), request.nameEn());
    updateMenuDescriptions(item, request);
    applyOffer(item, request);
    restaurant.addMenuItem(item);
    return menuResponse(item);
  }

  @Transactional
  public MenuItem updateMenuItem(String restaurantId, String itemId, SaveMenuItemRequest request) {
    RestaurantEntity restaurant = findEntityById(restaurantId);
    MenuItemEntity item = findMenuItemEntity(restaurant.getId(), itemId);
    if (request.options() != null) item.setOptions(request.options());
    item.update((request.nameAr() != null ? request.nameAr() : request.name()).trim(), (request.description() == null ? item.getDescription() : request.description().trim()), request.price());
    if (request.nameAr() != null && request.nameEn() != null) item.setBilingualName(request.nameAr(), request.nameEn());
    updateMenuDescriptions(item, request);
    applyOffer(item, request);
    if (request.photoUrl() != null) item.setPhotoUrl(request.photoUrl().trim());
    if (request.category() != null) item.setCategory(MenuCategoryCatalog.requireCategory(restaurant, request.category()));
    return menuResponse(item);
  }

  private record Descriptions(String ar, String en) {}

  private Descriptions validatedDescriptions(String ar, String en, String legacy) {
    if (ar == null && en == null && (legacy == null || legacy.isBlank())) return null;
    String arabic = ar == null ? "" : ar.strip();
    String english = en == null ? "" : en.strip();
    if ((ar == null && en == null) || arabic.isEmpty() != english.isEmpty())
      throw new IllegalArgumentException("اكتب الوصف بالعربي والإنجليزي أو اترك الحقلين فارغين / Enter both descriptions or leave both blank.");
    if (!arabic.isEmpty() && (!arabic.matches("(?s).*\\p{IsArabic}.*") || !english.matches("(?s).*[A-Za-z].*")))
      throw new IllegalArgumentException("اكتب كل وصف بلغته / Enter each description in its specified language.");
    return new Descriptions(arabic, english);
  }

  private void updateMenuDescriptions(MenuItemEntity item, SaveMenuItemRequest request) {
    var descriptions = validatedDescriptions(request.descriptionAr(), request.descriptionEn(), null);
    if (descriptions != null) item.setDescriptions(descriptions.ar(), descriptions.en());
  }

  private void applyOffer(MenuItemEntity item, SaveMenuItemRequest request) {
    var before = offerTerms(item);
    updateOfferTerms(item, request);
    queueOfferChange(item, before);
  }

  private List<?> offerTerms(MenuItemEntity item) {
    return java.util.Arrays.asList(item.getOfferPercent(), item.getOfferPrice(), item.getOfferStart(), item.getOfferEnd());
  }

  public record MenuOfferUpdate(@jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(99) Integer offerPercent,
      @jakarta.validation.constraints.Min(1) Integer offerPrice, java.time.LocalDate offerStart, java.time.LocalDate offerEnd) {}

  @Transactional
  public MenuItem updateMenuOffer(String restaurantId, String itemId, MenuOfferUpdate request) {
    var item = findMenuItemEntity(restaurantId, itemId);
    var before = offerTerms(item);
    if (request.offerPercent() != null && request.offerPrice() != null)
      throw new IllegalArgumentException("Choose either a percentage or an offer price");
    if (request.offerPercent() != null)
      item.setPercentageOffer(request.offerPercent(), request.offerStart(), request.offerEnd());
    else
      item.setOffer(request.offerPrice(), request.offerStart(), request.offerEnd());
    queueOfferChange(item, before);
    return menuResponse(item);
  }

  private void queueOfferChange(MenuItemEntity item, List<?> previousTerms) {
    if (!previousTerms.equals(offerTerms(item)))
      item.setOfferAnnouncementPending(item.getOfferPercent() != null || item.getOfferPrice() != null);
  }

  private void updateOfferTerms(MenuItemEntity item, SaveMenuItemRequest request) {
    if (Boolean.FALSE.equals(request.offerEnabled())) item.setOffer(null,null,null);
    else if (Boolean.TRUE.equals(request.offerEnabled())) {
      if (request.offerPercent() != null) {
        item.setPercentageOffer(request.offerPercent(), request.offerStart(), request.offerEnd());
        return;
      }
      if (request.offerPrice() == null) throw new IllegalArgumentException("Offer price is required");
      item.setOffer(request.offerPrice(),request.offerStart(),request.offerEnd());
    } else if (item.getOfferPrice() != null) item.setOffer(item.getOfferPrice(),item.getOfferStart(),item.getOfferEnd());
  }

  @Transactional
  public void deleteMenuItem(String restaurantId, String itemId) {
    RestaurantEntity restaurant = findEntityById(restaurantId);
    MenuItemEntity item = findMenuItemEntity(restaurant.getId(), itemId);
    restaurant.removeMenuItem(item);
  }

  @Transactional
  public void delete(String restaurantId) {
    restaurantRepository.delete(findEntityById(restaurantId));
  }

  @Transactional
  public Restaurant setActive(String restaurantId, boolean active) {
    RestaurantEntity entity = findEntityById(restaurantId);
    entity.setActive(active);
    return toResponse(entity);
  }

  @Transactional
  public MenuItem setMenuItemActive(String restaurantId, String itemId, boolean active) {
    MenuItemEntity item = findMenuItemEntity(restaurantId, itemId);
    item.setActive(active);
    return menuResponse(item);
  }

  @Transactional(readOnly = true)
  public List<Restaurant> findPublic(String category, String search) {
    String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
    return findAll(category, null).stream().filter(Restaurant::active)
      .filter(r -> query.isBlank() || r.name().toLowerCase(Locale.ROOT).contains(query)
        || r.menu().stream().filter(MenuItem::active).anyMatch(i -> i.name().toLowerCase(Locale.ROOT).contains(query)
          || (i.nameEn() != null && i.nameEn().toLowerCase(Locale.ROOT).contains(query))))
      .toList();
  }

  @Transactional(readOnly = true)
  public Restaurant findPublicById(String id) {
    Restaurant restaurant = findById(id);
    if (!restaurant.active()) throw new RestaurantNotFoundException(id);
    return restaurant;
  }

  private MenuItem menuResponse(MenuItemEntity item) {
    return new MenuItem(item.getId(), item.getName(), item.getDescription(), item.getPrice(),
      item.getPhotoUrl(), item.getCategory(), item.isActive(), item.getOptions(), item.getOfferPrice(),
      item.getOfferStart(), item.getOfferEnd(), item.getNameAr(), item.getNameEn(), item.getOfferPercent(), item.getDescriptionAr(), item.getDescriptionEn());
  }

  private Restaurant toResponse(RestaurantEntity entity) {
    return new Restaurant(
      entity.getId(),
      entity.getName(),
      entity.getCategory(),
      entity.getRatingCount() == 0 ? "New" : entity.getRating(),
      entity.getDeliveryTime(),
      entity.getMinimumOrder(),
      entity.getArt(),
      entity.getMenu().stream()
        .map(this::menuResponse)
        .toList(),
      entity.getDetails(),
      entity.isActive(),
      entity.getRatingCount(), entity.getAdditionalCategories()
    );
  }

  @Transactional
  public Restaurant addMenuCategory(String restaurantId, String name) {
    return addMenuCategory(restaurantId, name, null);
  }

  @Transactional
  public Restaurant addMenuCategory(String restaurantId, String nameAr, String nameEn) {
    RestaurantEntity entity = findEntityById(restaurantId);
    MenuCategoryCatalog.add(entity, nameAr, nameEn);
    return toResponse(entity);
  }

  @Transactional
  public Restaurant deleteMenuCategory(String restaurantId, String name) {
    RestaurantEntity entity = findEntityById(restaurantId);
    String category = name.trim();
    if (category.isEmpty()) throw new IllegalArgumentException("Category name is required");
    RestaurantDetails details = entity.getDetails();
    if (details != null && details.menuCategories != null) {
      details.menuCategories = details.menuCategories.stream()
        .filter(value -> !category.equals(value.trim())).collect(java.util.stream.Collectors.toCollection(java.util.ArrayList::new));
    }
    if (details != null && details.menuCategoryDefinitions != null) details.menuCategoryDefinitions = details.menuCategoryDefinitions.stream().filter(c -> !category.equals(c.id())).toList();
    entity.getMenu().stream()
      .filter(item -> item.getCategory() != null && category.equals(item.getCategory().trim()))
      .forEach(item -> item.setCategory(null));
    return toResponse(entity);
  }

  private void updateDetails(RestaurantEntity entity, SaveRestaurantRequest request) {
    var details = entity.getDetails();
    if (details == null) details = new RestaurantDetails();

    details.nameAr = request.nameAr().trim();
    details.nameEn = request.nameEn().trim();
    details.photoUrl = request.photoUrl().trim();
    details.openingTime = request.openingTime();
    details.closingTime = request.closingTime();
    details.addressAr = request.addressAr().trim();
    details.addressEn = request.addressEn().trim();
    details.address = details.addressAr;
    details.latitude = request.latitude();
    details.longitude = request.longitude();
    String mapsUrl = request.mapsUrl() == null ? "" : request.mapsUrl().trim();
    if (!mapsUrl.isEmpty() && !GoogleMapsLocation.isValid(mapsUrl)) {
      throw new IllegalArgumentException("Invalid Google Maps location URL");
    }
    details.mapsUrl = mapsUrl.isEmpty() ? null : mapsUrl;
    var descriptions = validatedDescriptions(request.descriptionAr(), request.descriptionEn(), request.description());
    if (descriptions != null) {
      details.descriptionAr = descriptions.ar();
      details.descriptionEn = descriptions.en();
      details.description = descriptions.ar();
    }
    if (request.storeType() != null) details.storeType = request.storeType();
    if (request.priority() != null) details.priority = request.priority();
    entity.setDetails(details);
  }

}
