package com.carrental.car_rental_backend.auth.util;

import java.util.Locale;

import org.springframework.util.StringUtils;

import jakarta.servlet.http.HttpServletRequest;

public final class ClientInfoExtractor {
  private static final int MAX_DEVICE_NAME_LENGTH = 255;
  private static final int MAX_IP_LENGTH = 45;

  private ClientInfoExtractor() {}

  public static String extractDeviceName(HttpServletRequest request) {
    if (request == null) return "Unknown Device";
    String headerUserAgentContent = request.getHeader("User-Agent");
    if (!StringUtils.hasText(headerUserAgentContent)) return "Unknown Device";
    
    // User agent của header request do client gửi tới sẽ có dạng:
    // Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36
    String userAgentInfo = headerUserAgentContent.toLowerCase(Locale.ROOT);

    String browserName = "";

    if (userAgentInfo.contains("edg")) {
      browserName = "Edge";
    } else if (userAgentInfo.contains("opr") || userAgentInfo.contains("opera")) {
      browserName = "Opera";
    } else if (userAgentInfo.contains("chrome") || userAgentInfo.contains("crios")) {
      browserName = "Chrome";
    } else if (userAgentInfo.contains("firefox") || userAgentInfo.contains("fxios")) {
      browserName = "Firefox";
    } else if (userAgentInfo.contains("safari")) {
      browserName = "Safari";
    } else if (userAgentInfo.contains("postman")) {
      browserName = "Postman";
    } else if (userAgentInfo.contains("curl")) {
      browserName = "cURL";
    } else {
      browserName = "Unknown Browser";
    }

    String os = "";

    if (userAgentInfo.contains("iphone") || userAgentInfo.contains("ipad")) {
      os = "iOS";
    } else if (userAgentInfo.contains("android")) {
      os = "Android";
    } else if (userAgentInfo.contains("windows")) {
      os = "Windows";
    } else if (userAgentInfo.contains("mac os") || userAgentInfo.contains("macintosh")) {
      os = "macOS";
    } else if (userAgentInfo.contains("linux")) {
      os = "Linux";
    } else{
      os = "";
    }
    
    if (StringUtils.hasText(os)) {
      return truncate(browserName + " on " + os, MAX_DEVICE_NAME_LENGTH);
    } else {
      return truncate(browserName, MAX_DEVICE_NAME_LENGTH);
    }
  }

  public static String extractClientIp(HttpServletRequest request) {
    if (request == null) return null;

    String allForwardedIpAsString = request.getHeader("X-Forwarded-For");
    if (StringUtils.hasText(allForwardedIpAsString)) {
      String[] allForwardedIpAsArray = allForwardedIpAsString.split(",");
      if (allForwardedIpAsArray.length > 0) {
        String firstIp = allForwardedIpAsArray[0].trim();
        if (StringUtils.hasText(firstIp) && !"unknown".equalsIgnoreCase(firstIp)) {
          return truncate(firstIp, MAX_IP_LENGTH);
        }
      }
    }

    String xRealIp = request.getHeader("X-Real-IP");
    if (StringUtils.hasText(xRealIp)) {
      String trimmedXRealIp = xRealIp.trim();
      if (!"unknown".equalsIgnoreCase(trimmedXRealIp)) {
        return truncate(trimmedXRealIp, MAX_IP_LENGTH);
      }
    }

    String remoteAddr = request.getRemoteAddr();
    if (StringUtils.hasText(remoteAddr)) {
      String trimmedRemoteAddr = remoteAddr.trim();
      return truncate(trimmedRemoteAddr, MAX_IP_LENGTH);
    }

    return null;
  }

  private static String truncate(String value, int maxLength) {
    if (value == null) return null;

    if (value.length() <= maxLength) return value;

    return value.substring(0, maxLength);
  }
}
