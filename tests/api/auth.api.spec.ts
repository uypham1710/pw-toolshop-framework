import { test, expect } from "../../src/fixtures";
import { config } from "../../src/config/env";

test.describe("Auth API", { tag: ["@api"] }, () => {
  test("POST /users/login returns 200 for valid credentials", async ({
    authClient,
  }) => {
    const response = await authClient.login({
      email: config.customer.email,
      password: config.customer.password,
    });
    expect(response).toMatchObject({
      access_token: expect.any(String),
      token_type: "bearer",
      expires_in: expect.any(Number),
    });
  });

  test("POST /users/login returns 401 for invalid credentials", async ({
    authClient,
  }) => {
    const response = await authClient.loginRaw({
      email: "invalid@example.com",
      password: "wrongpassword",
    });
    expect(response.status()).toBe(401);
  });
});
