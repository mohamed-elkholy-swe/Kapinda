package com.deliveryapp.restaurant;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.regex.Pattern;

public final class GoogleMapsLocation {
  public record Coordinates(double latitude, double longitude) {}
  private static final String NUMBER = "(-?[0-9]+(?:\\.[0-9]+)?)";
  private static final Pattern PAIR = Pattern.compile(NUMBER + "\\s*,\\s*" + NUMBER);
  private static final Pattern PLACE_PIN = Pattern.compile("!3d" + NUMBER + "!4d" + NUMBER + "(?=!|/|$)");

  public static Coordinates coordinates(String value) {
    if (value == null || !isValid(value)) return null;
    URI uri = URI.create(value);
    String query = uri.getRawQuery();
    if (query != null) {
      for (String parameter : query.split("&")) {
        String[] entry = parameter.split("=", 2);
        if (entry.length != 2 || !Set.of("q", "query").contains(entry[0])) continue;
        var match = PAIR.matcher(URLDecoder.decode(entry[1], StandardCharsets.UTF_8).trim());
        if (match.matches()) return validPair(match.group(1), match.group(2));
      }
    }
    var place = PLACE_PIN.matcher(uri.getPath());
    return place.find() ? validPair(place.group(1), place.group(2)) : null;
  }

  private static Coordinates validPair(String latitude, String longitude) {
    double lat = Double.parseDouble(latitude), lng = Double.parseDouble(longitude);
    return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? new Coordinates(lat, lng) : null;
  }
  private static final Set<String> HOSTS = Set.of("google.com","www.google.com","maps.google.com","google.com.eg","www.google.com.eg","maps.google.com.eg");
  static boolean isValid(String value) {
    try {
      URI uri = URI.create(value);
      String host = uri.getHost(), path = uri.getPath();
      if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getUserInfo()!=null || (uri.getPort()!=-1 && uri.getPort()!=443)) return false;
      host = host.toLowerCase(java.util.Locale.ROOT);
      return ("maps.app.goo.gl".equals(host)&&path!=null&&path.length()>1)
        || ("goo.gl".equals(host)&&path!=null&&path.startsWith("/maps/"))
        || (HOSTS.contains(host)&&(host.startsWith("maps.")||"/maps".equals(path)||(path!=null&&path.startsWith("/maps/"))));
    } catch(IllegalArgumentException e) {
      return false;
    }
  }
}
