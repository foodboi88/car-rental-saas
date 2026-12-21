package com.carrental.car_rental_backend.common.exception;

import org.springframework.http.HttpStatus;

import lombok.Getter;

@Getter
public enum ErrorCode {
  // System Errors
  INTERNAL_SERVER_ERROR("ERR_500", "Lỗi hệ thống nội bộ", HttpStatus.INTERNAL_SERVER_ERROR),
  UNAUTHORIZED("AUTH_UNAUTHORIZED", "Chưa xác thực hoặc Token không hợp lệ", HttpStatus.UNAUTHORIZED),
  TOKEN_EXPIRED("AUTH_TOKEN_EXPIRED", "Phiên truy cập (Access Token) đã hết hạn", HttpStatus.UNAUTHORIZED),
  SESSION_REVOKED("AUTH_SESSION_REVOKED", "Phiên đăng nhập đã hết hạn hoặc bị thu hồi từ thiết bị khác", HttpStatus.UNAUTHORIZED),
  ACCOUNT_LOCKED("AUTH_ACCOUNT_LOCKED", "Tài khoản của bạn đã bị khóa", HttpStatus.UNAUTHORIZED),
  BRANCH_ACCESS_DENIED("BRANCH_ACCESS_DENIED", "Chi nhánh hiện tại đã bị khóa hoặc bạn đã bị thu hồi quyền trên nhánh này. Vui lòng chọn nhánh khác !", HttpStatus.FORBIDDEN),
  FORBIDDEN("AUTH_FORBIDDEN", "Bạn không có quyền thực hiện thao tác này", HttpStatus.FORBIDDEN),
  BAD_REQUEST("ERR_400", "Dữ liệu yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  RESOURCE_NOT_FOUND("ERR_404", "Không tìm thấy tài nguyên yêu cầu", HttpStatus.NOT_FOUND),
  VALIDATION_ERROR("VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ", HttpStatus.BAD_REQUEST),
  MALFORMED_JSON("MALFORMED_JSON", "Dữ liệu JSON gửi lên không đúng định dạng", HttpStatus.BAD_REQUEST),

  // Business Custom Errors
  TENANT_ACCESS_DENIED("TENANT_ACCESS_DENIED", "Bạn không thuộc Tenant này", HttpStatus.FORBIDDEN),
  VEHICLE_NOT_AVAILABLE("VEHICLE_NOT_AVAILABLE", "Xe đã có lịch đặt hoặc đang bảo dưỡng", HttpStatus.CONFLICT),
  BOOKING_EXPIRED("BOOKING_EXPIRED", "Thời gian giữ chỗ tạm thời đã hết hạn", HttpStatus.BAD_REQUEST),
  TENANT_DOMAIN_ALREADY_EXISTS("TENANT_DOMAIN_ALREADY_EXISTS", "Domain của nhà xe đã được sử dụng",
      HttpStatus.CONFLICT),
  TENANT_ADMIN_NOT_FOUND("TENANT_ADMIN_NOT_FOUND", "Không tìm thấy tài khoản được chọn làm chủ nhà xe",
      HttpStatus.NOT_FOUND),
  TENANT_ADMIN_INACTIVE("TENANT_ADMIN_INACTIVE", "Tài khoản chủ nhà xe đang bị khóa", HttpStatus.BAD_REQUEST),
  TENANT_DEFAULT_PERMISSION_MISSING("TENANT_DEFAULT_PERMISSION_MISSING",
      "Không thể tạo nhà xe vì cấu hình quyền mặc định chưa đầy đủ", HttpStatus.INTERNAL_SERVER_ERROR),
  TENANT_ADMIN_IDS_DUPLICATED("TENANT_ADMIN_IDS_DUPLICATED", "Danh sách chủ nhà xe có tài khoản bị trùng.",
      HttpStatus.BAD_REQUEST),
  TENANT_ADMIN_IS_SUPER_ADMIN("TENANT_ADMIN_IS_SUPER_ADMIN",
      "Tài khoản quản trị hệ thống không thể làm chủ nhà xe", HttpStatus.BAD_REQUEST),
  TENANT_ADMIN_ALREADY_ASSIGNED("TENANT_ADMIN_ALREADY_ASSIGNED", "Tài khoản này đã là chủ của nhà xe",
      HttpStatus.CONFLICT),
  TENANT_ADMIN_ROLE_MISSING("TENANT_ADMIN_ROLE_MISSING", "Nhà xe chưa có vai trò chủ nhà xe",
      HttpStatus.INTERNAL_SERVER_ERROR),
  TENANT_ADMIN_NOT_ASSIGNED("TENANT_ADMIN_NOT_ASSIGNED", "Tài khoản này không phải chủ của nhà xe",
      HttpStatus.NOT_FOUND),
  TENANT_LAST_ADMIN_CANNOT_BE_REMOVED("TENANT_LAST_ADMIN_CANNOT_BE_REMOVED",
      "Không thể gỡ chủ cuối cùng của nhà xe", HttpStatus.CONFLICT),
  TENANT_NOT_FOUND("TENANT_NOT_FOUND", "Không tìm thấy nhà xe", HttpStatus.NOT_FOUND),
  METHOD_NOT_ALLOWED("ERR_405", "Phương thức HTTP không được hỗ trợ cho tài nguyên này", HttpStatus.METHOD_NOT_ALLOWED),
  UNSUPPORTED_MEDIA_TYPE("ERR_415", "Định dạng dữ liệu gửi lên (Content-Type) không được hỗ trợ", HttpStatus.UNSUPPORTED_MEDIA_TYPE),
  TENANT_CONTEXT_MISMATCH("TENANT_CONTEXT_MISMATCH", "Bạn đã chọn làm việc ở 1 Nhà xe khác trên 1 tab khác. Vui lòng chọn đúng tab để tiếp tục làm việc!", HttpStatus.CONFLICT),
  TENANT_CONFIG_STALE("TENANT_CONFIG_STALE", "Cấu hình đã được người khác thay đổi. Vui lòng tải lại rồi sửa lại",
      HttpStatus.CONFLICT);

  private final String code;
  private final String message;
  private final HttpStatus httpStatus;

  ErrorCode(String code, String message, HttpStatus httpStatus) {
    this.code = code;
    this.message = message;
    this.httpStatus = httpStatus;
  }
}
