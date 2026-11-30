import { test as apiTest } from "./api.fixture";
import { AuthClient } from "../api/auth.client";
import { newApiContext } from "../api/http";
import type { RegisterForm } from "../data/types";
import { config } from "../config/env";
import { createUser, toCreateUserRequest } from "../data/user.factory";

type NewUser = RegisterForm & { id: string };

type DataFixtures = {
  newUser: NewUser;
};

type DataWorkerFixtures = {
  adminToken: string;
};

export const test = apiTest.extend<DataFixtures, DataWorkerFixtures>({
  adminToken: [
    async ({ playwright }, use) => {
      const context = await newApiContext(playwright.request, config.apiUrl);
      const { access_token } = await new AuthClient(context).login({
        email: config.admin.email,
        password: config.admin.password,
      });
      await context.dispose();
      await use(access_token);
    },
    { scope: "worker" },
  ],

  newUser: async ({ usersClient, adminToken }, use) => {
    // Setup: tạo user mới qua API
    const form = createUser();
    const createdUserResponse = await usersClient.register(
      toCreateUserRequest(form),
    );
    const newUser: NewUser = { ...form, id: createdUserResponse.id };

    await use(newUser);

    // Teardown: chạy cả khi test fail
    await usersClient.deleteUser(newUser.id, adminToken);
  },
});
