import { describe, it, expect } from "vitest";
import {
  VerifyLoginOtpResponse,
  SetInitialPasswordRequest,
  SetInitialPasswordResponse,
  isPendingApprovalResponse,
} from "@/types/auth";

describe("Auth OTP & Initial Password Flow", () => {
  it("detects pending onboarding session and requires waiting for approval", () => {
    const pendingOnboardingPayload: VerifyLoginOtpResponse = {
      verified: true,
      first_time_login: false,
      setup_token:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJheXVzaGdhd2FsaTY1QGdtYWlsLmNvbSIsImVtYWlsIjoiYXl1c2hnYXdhbGk2NUBnbWFpbC5jb20iLCJzY29wZSI6Im9uYm9hcmRpbmciLCJleHAiOjE3OTU1MTE4MjAsImlhdCI6MTc5NTUwNDYyMH0.AUtbsh4y_g1VEUOzUH-IGk105XjobCHSY7l4PjucI3g",
      access_token: null,
      refresh_token: null,
      token_type: "bearer",
      org_code: null,
      org_id: null,
      message: "OTP verified successfully. Pending onboarding session found.",
    };

    expect(isPendingApprovalResponse(pendingOnboardingPayload)).toBe(true);
  });
  it("validates first_time_login response and setup_token presence", () => {
    const firstTimeResponse: VerifyLoginOtpResponse = {
      verified: true,
      first_time_login: true,
      setup_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.scopedSetupToken",
      access_token: null,
      refresh_token: null,
      token_type: "bearer",
      org_code: "ORG1001",
      org_id: 1,
      message: "OTP verified successfully. First-time login: please set your password to complete setup.",
    };

    expect(firstTimeResponse.verified).toBe(true);
    expect(firstTimeResponse.first_time_login).toBe(true);
    expect(firstTimeResponse.setup_token).toBeTruthy();
    expect(firstTimeResponse.access_token).toBeNull();
  });

  it("validates subsequent login response directly returns full tokens", () => {
    const existingUserResponse: VerifyLoginOtpResponse = {
      verified: true,
      first_time_login: false,
      setup_token: null,
      access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fullAccessToken",
      refresh_token: "a4f89d38c641f92e47bf10c73e918231bb482910",
      token_type: "bearer",
      org_code: "ORG1001",
      org_id: 1,
      message: "Login successful",
    };

    expect(existingUserResponse.verified).toBe(true);
    expect(existingUserResponse.first_time_login).toBe(false);
    expect(existingUserResponse.setup_token).toBeNull();
    expect(existingUserResponse.access_token).toBeTruthy();
  });

  it("creates valid SetInitialPasswordRequest payload", () => {
    const setupToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.scopedSetupToken";
    const newPassword = "LeadLens@123456";
    const confirmPassword = "LeadLens@123456";

    const payload: SetInitialPasswordRequest = {
      setup_token: setupToken,
      password: newPassword,
      confirm_password: confirmPassword,
    };

    expect(payload.setup_token).toBe(setupToken);
    expect(payload.password).toBe(newPassword);
    expect(payload.confirm_password).toBe(payload.password);
  });

  it("handles SetInitialPasswordResponse auto-login", () => {
    const response: SetInitialPasswordResponse = {
      access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.newSessionToken",
      token_type: "bearer",
      must_change_password: false,
      org_code: "ORG1001",
      org_id: 1,
      refresh_token: "a4f89d38c641f92e47bf10c73e918231bb482910",
    };

    expect(response.access_token).toBeTruthy();
    expect(response.must_change_password).toBe(false);
    expect(response.token_type).toBe("bearer");
    expect(response.org_code).toBe("ORG1001");
  });
});
