package com.carrental.car_rental_backend.auth.scheduler;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.carrental.car_rental_backend.auth.service.SessionManagerService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
@RequiredArgsConstructor
public class SessionCleanupTask {
  private final SessionManagerService sessionManagerService;

  @Scheduled(cron = "${app.auth.session-cleanup-cron:0 0 2 * * *}")
  public void cleanupSessions() {
    try {
      int deletedCount = this.sessionManagerService.cleanupExpiredAndOldRevokedSessions();
      log.info("Số bản ghi session đã xóa {}:", deletedCount);
    } catch (Exception exception) {
      log.error("Xóa session thất bại do lỗi: {}", exception.getMessage(), exception);
    }
  }
}
