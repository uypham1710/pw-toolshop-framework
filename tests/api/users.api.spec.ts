import { test, expect } from "../../src/fixtures";
import { createUser, toCreateUserRequest } from "../../src/data/user.factory";

test.describe("User API tests", { tag: ["@api"] }, () => {
  test("Create user with existing email", async ({ newUser, usersClient }) => {
    await test.step("Register new user with existing email", async () => {
      const form = createUser({ emailAddress: newUser.emailAddress });
      const response = await usersClient.registerRaw(toCreateUserRequest(form));
      expect(response.status()).toBe(409);
    });
  });

  // leak chỉ xảy ra khi DELETE hỏng, và khi đó teardown bằng DELETE cũng không dọn được.
  test("Delete user", async ({ adminToken, usersClient, authClient }) => {
    await test.step("Delete user with admin token", async () => {
      const form = createUser();
      const createUserResponse = await usersClient.register(
        toCreateUserRequest(form),
      );
      const response = await usersClient.deleteUserRaw(
        createUserResponse.id,
        adminToken,
      );
      expect(response.status()).toBe(204);
      const authResponse = await authClient.loginRaw({
        email: form.emailAddress,
        password: form.password,
      });
      expect(authResponse.status()).toBe(401);
    });
  });
});
