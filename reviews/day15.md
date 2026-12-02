# Review day15 — API test suite riêng (`tests/api`)

**Commit:** `bfa6e35 day15: create more api test cases`
**Mục tiêu roadmap (D15):** API test suite riêng (`tests/api`).
**Review lúc:** 2026-11-30

## Kiểm tra tự động

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | ✅ pass |
| `npx eslint .` | ✅ pass |
| `npx prettier --check .` | ✅ pass (đã sửa tên `.prettierignore` bị gõ sai) |
| `npx playwright test --reporter=list` | ✅ 28/28 pass (10 API, 18 setup/UI/e2e) |

Mục tiêu D15 **đạt**: có project `api` riêng (không cần browser, không phụ thuộc `setup`), tag `@api`, script `test:api`, tách spec theo resource (`auth` / `categories` / `products` / `users`).

---

## Issues

### [High] tests/api/users.api.spec.ts:23-27 — test "Delete user" luôn pass, kể cả khi delete không chạy

- **Vấn đề:** để kiểm tra user đã bị xóa, test login bằng `createUser().emailAddress` / `createUser().password`. Mỗi lần gọi `createUser()` lại sinh ra một **email unique mới** (`uniqueEmail()`), nên đây là một user chưa từng tồn tại, không phải user vừa xóa.
- **Vì sao nghiêm trọng:** login bằng một email không tồn tại thì lúc nào cũng trả 401. Vậy `expect(authResponse.status()).toBe(401)` không bao giờ fail. Nếu `DELETE /users/{id}` không làm gì cả (vẫn trả 204 nhưng không xóa), test vẫn xanh. Đây là **false positive**, loại bug tệ nhất trong test code vì nó tạo ra niềm tin sai.
- **Hint:**
  - Gọi factory **một lần**, giữ kết quả trong một biến, rồi dùng chính biến đó cho cả register lẫn login.
  - Cách tự kiểm tra: tạm comment dòng delete rồi chạy lại. Nếu test vẫn pass thì assertion đó không kiểm tra được gì. Nên tập thói quen "làm cho test fail ít nhất một lần".
  - Có thể kiểm tra chặt hơn: sau khi xóa, `GET /users/{id}` (dùng admin token) phải trả 404. Cách này đúng ý "đã xóa" hơn là "không login được".

### [Medium] tests/api/users.api.spec.ts:15-17 — user tạo trong test không được cleanup nếu test fail giữa chừng

- **Vấn đề:** user được tạo inline trong test. Nếu `deleteUserRaw` trả về status khác 204 (assertion fail) thì không có gì dọn user đó. Trong khi đó, fixture `newUser` của bạn đã giải quyết đúng vấn đề này bằng teardown sau `use()`.
- **Vì sao:** chạy lặp trên CI sẽ để lại rác trong DB dùng chung của practicesoftwaretesting.com. Đây là thói quen kiểu `setUp` viết thẳng trong thân test (unittest/Selenium). Trong Playwright, setup/teardown nên nằm trong fixture.
- **Hint:** cái khó ở đây là test này **chính là** test delete, nên teardown của `newUser` sẽ gọi delete lần hai và nhận 404 → `ensureOk` throw. Có vài hướng, bạn tự chọn:
  - teardown của fixture chấp nhận 404 (user đã bị xóa trong test thì coi như xong), hoặc
  - thêm một biến thể fixture / option kiểu "cleanup nếu còn tồn tại".
  - Keyword: [fixture teardown](https://playwright.dev/docs/test-fixtures#creating-a-fixture), [fixture options](https://playwright.dev/docs/test-fixtures#fixtures-options).

### [Low] src/fixtures/data.fixture.ts:19-30 — `adminToken` scope worker: token có thể hết hạn và context bị leak khi login lỗi

- **Vấn đề 1:** token sống suốt vòng đời worker. `AuthResponse` có `expires_in`. Nếu TTL ngắn (JWT của Toolshop thường chỉ vài phút) mà suite dài lên (thêm UI test chạy chung worker, retries trên CI với `workers: 1`), các lần teardown `deleteUser` về sau có thể bị 401 → fail ngẫu nhiên.
- **Vấn đề 2:** nếu `login()` throw thì dòng `context.dispose()` không được chạy.
- **Hint:** in thử `expires_in` để biết TTL thật. Với dispose, nghĩ tới `try/finally`, giống `with` / `finally` bên Python. Hiện tại chưa cần sửa gấp, chỉ cần biết risk này tồn tại.

### [Low] tests/api/users.api.spec.ts:4-5, 13 — naming chưa đồng bộ với các spec API khác

- **Vấn đề:** `auth` / `products` / `categories` đặt tên theo kiểu `"<METHOD> <endpoint> returns <status> ..."`, còn file này dùng `"Create user with existing email"`, `"Delete user"` và describe `"User API tests"`.
- **Vì sao:** đọc report thì không biết expected result là gì (409? 422?).
- **Hint:** theo đúng convention bạn đã đặt, ví dụ dạng `POST /users/register returns 409 ...`, và describe là `"Users API"`.

### [Low] tests/api/users.api.spec.ts:6, 14 — `test.step` bọc cả test chỉ có một step

- **Vấn đề:** mỗi test chỉ có đúng một `test.step` bọc toàn bộ thân test, nên report không có thêm thông tin gì mà code lại thêm một tầng lồng.
- **Hint:** `test.step` có ích khi tách test thành nhiều giai đoạn có ý nghĩa (Arrange / Act / Verify), như bạn đã làm ở hybrid test day14. Ví dụ test delete có thể tách thành 3 step: create → delete → verify gone. Xem [test.step](https://playwright.dev/docs/api/class-test#test-step).

### [Low] tests/api/auth.api.spec.ts:5-9 — tên test nói "returns 200" nhưng không assert 200

- **Vấn đề:** test dùng `authClient.login()` (typed), hàm này chỉ đảm bảo `response.ok()`, tức là bất kỳ status 2xx nào. Status code không hề được assert trực tiếp.
- **Hint:** nếu tên test đã hứa một status cụ thể thì dùng hàm `*Raw` để assert status, rồi mới parse body. Hoặc đổi tên test cho đúng với cái nó thật sự kiểm tra (shape của token response).

### [Low] package.json — `test:api` lọc theo tag, trong khi đã có project `api`

- **Vấn đề:** hiện có hai nguồn định nghĩa "API test": tag `@api` và project `api` (match theo `tests/api/**`). Nếu sau này có file trong `tests/api` quên gắn tag, hoặc test UI lỡ gắn `@api`, thì hai cách lọc sẽ cho kết quả khác nhau.
- **Hint:** cân nhắc `--project=api`. Project là ranh giới cấu hình (không browser, không storageState), còn tag hợp hơn cho việc lọc ngang (smoke/regression). Xem [projects](https://playwright.dev/docs/test-projects) và [tags](https://playwright.dev/docs/test-annotations#tag-tests).

---

## Thói quen Selenium/Python cần để ý

- **Setup inline trong test** (`users.api.spec.ts` "Delete user") giống `setUp` của unittest hay pre-condition viết tay trong Selenium. Playwright muốn setup/teardown nằm trong fixture để teardown **luôn chạy**. Bạn đã làm đúng việc này với `newUser`, chỉ cần áp dụng nhất quán.
- Còn lại hôm nay không thấy explicit wait, sleep hay `getText` rồi assert thủ công. Tốt.

## Làm tốt

1. **Worker-scoped `adminToken`** (`data.fixture.ts:19-30`): dùng đúng cú pháp tuple `[fn, { scope: "worker" }]` và generic thứ hai của `extend<TestFixtures, WorkerFixtures>`. Mỗi worker chỉ login admin một lần thay vì mỗi test một lần. Đây là phần tương đương `scope="session"` / `"module"` của pytest fixture.
2. **Biến "cần verify" thành test**: bạn xóa comment `// null khi trang rỗng, cần verify` trong `common.ts` và viết test `GET /products returns an empty page beyond last_page` để chứng minh `from` / `to` là `null`. Type `number | null` giờ có test làm bằng chứng, không còn là phỏng đoán. Test cũng không hardcode `?page=999` mà tính từ `last_page + 1`.
3. **Assertion có message + `toMatchObject` với `expect.any(...)`** (`categories.api.spec.ts`): kiểm tra shape linh hoạt mà không phụ thuộc dữ liệu cụ thể, và message `Sub-category "X" should reference parent "Y"` giúp đọc ra ngay phần tử nào sai khi chạy trong loop. Refactor `newApiContext()` để dùng chung cho cả fixture test-scope và worker-scope cũng gọn.

## Score

| Tiêu chí | Điểm |
|---|---|
| Correctness | 2 / 3 (test delete là false positive) |
| Locator & waiting (API: không wait thừa, dùng auto-retry / raw vs typed hợp lý) | 3 / 3 |
| Structure / POM (client layer + fixtures) | 1.5 / 2 (setup inline ở test delete) |
| Readability & TS quality | 1.5 / 2 (naming không đồng bộ, step thừa) |
| **Tổng** | **8 / 10** |

**Kết luận: NEEDS FIX.** Điểm đạt ≥ 7 nhưng còn 1 issue **High** (test delete luôn pass).

## Câu hỏi kiểm tra hiểu bài

`adminToken` để `scope: "worker"` còn `newUser` để scope test (mặc định). Nếu đổi `newUser` thành `scope: "worker"`:
(a) test `Create user with existing email` và các test khác dùng `newUser` trong cùng worker sẽ bị ảnh hưởng thế nào?
(b) Vì sao một worker fixture **không thể** phụ thuộc vào `usersClient` hiện tại? Gợi ý: xem scope của `apiContext`.

---

## Re-review 12:11 (2026-12-02)

**Phạm vi:** thay đổi chưa commit: `tests/api/users.api.spec.ts` và `docs/daily-log.md`.

### Kiểm tra tự động

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | ✅ pass |
| `npx eslint .` | ✅ pass |
| `npx playwright test --reporter=list` | ✅ 28/28 pass (16.5s, 6 workers) |

### Trạng thái các issue cũ

| Issue | Trạng thái |
|---|---|
| [High] "Delete user" luôn pass (false positive) | ✅ **Đã fix**: gọi `createUser()` một lần, giữ trong `form`, rồi dùng chính `form` cho register và login. Assertion 401 giờ thật sự kiểm tra được việc delete. |
| [Medium] user tạo inline không được cleanup | ⚖️ **Chấp nhận có lý do**: bạn ghi trade-off ở dòng 13. Xem ghi chú [Low] bên dưới. |
| [Low] `adminToken` worker scope: token hết hạn / leak context | ⏳ Chưa đổi (đã nói là chưa cần sửa gấp) |
| [Low] naming `users.api.spec.ts` không đồng bộ | ⏳ Chưa đổi |
| [Low] `test.step` bọc cả test chỉ có một step | ⏳ Chưa đổi |
| [Low] `auth.api.spec.ts` tên nói "returns 200" nhưng không assert 200 | ⏳ Chưa đổi |
| [Low] `test:api` lọc bằng tag thay vì `--project=api` | ⏳ Chưa đổi |

### Issue mới / ghi chú

**[Low] tests/api/users.api.spec.ts:13 — lập luận "leak chỉ xảy ra khi DELETE hỏng" đúng một phần**
- **Vấn đề:** có những trường hợp DELETE trong test fail nhưng một lần DELETE ở teardown lại thành công:
  - lỗi tạm thời (5xx, network blip trên CI),
  - `adminToken` worker-scoped hết hạn → 401 (đúng cái risk ở issue `adminToken` phía trên),
  - test fail **trước** khi gọi DELETE, ví dụ bạn thêm một assertion vào giữa register và delete. Lúc đó user chắc chắn bị leak.
- **Vì sao:** comment này là một quyết định có ý thức, và như vậy là tốt hơn để im. Nhưng khi đọc lại, nó dễ bị hiểu là "không bao giờ leak". Comment cũng chưa nói rõ "leak" là leak cái gì (user trong DB dùng chung).
- **Hint:** giữ nguyên cũng được, nhưng viết comment cụ thể hơn (leak cái gì, chấp nhận trong trường hợp nào). Nếu muốn chặt hơn: cho teardown của `newUser` coi 404 là "đã sạch". Khi đó test delete có thể dùng lại `newUser`, và setup inline biến mất.

**[Low] tests/api/users.api.spec.ts:25-29 — verify "đã xóa" bằng login 401 vẫn hơi gián tiếp**
- **Vấn đề:** 401 khi login chứng minh "không login được", nhưng không phân biệt được "user đã bị xóa" với "user bị disable / bị đổi password".
- **Hint:** bổ sung (không bắt buộc) `GET /users/{id}` bằng admin token và mong đợi 404. Tự kiểm chứng: tạm comment dòng DELETE, chạy lại, và test **phải đỏ**. Lần này nó sẽ đỏ thật. Hãy thử một lần để thấy sự khác biệt so với bản cũ.

**[Low] Chưa commit**
- Bản fix vẫn đang là working-tree change. Commit theo convention, ví dụ `day15: fix false-positive delete user test`.

### Làm tốt

1. **Fix đúng gốc của false positive**: bạn không chỉ sửa assertion mà sửa nguồn dữ liệu (một `form` duy nhất làm "source of truth" cho cả register lẫn login). Đây đúng là bài học "test data phải được tạo một lần rồi tham chiếu lại", không gọi factory nhiều lần như gọi getter.
2. **Ghi lại trade-off bằng comment thay vì im lặng bỏ qua review**: không làm theo gợi ý nhưng nói rõ vì sao. Đây là thói quen tốt khi làm việc nhóm. Chỉ cần comment chính xác hơn (xem issue trên).

### Score

| Tiêu chí | Điểm |
|---|---|
| Correctness | 3 / 3 (false positive đã fix, suite xanh) |
| Locator & waiting (API) | 3 / 3 |
| Structure / POM (client layer + fixtures) | 1.5 / 2 (setup inline trong test delete vẫn còn, dù có lý do) |
| Readability & TS quality | 1.5 / 2 (naming / step thừa chưa đổi) |
| **Tổng** | **9 / 10** |

**Kết luận: PASS ✅.** Score ≥ 7 và không còn issue High. High: 0 · Medium: 0 · Low: 8 (5 cũ + 3 mới).

### Câu hỏi kiểm tra hiểu bài

Giả sử teardown của `newUser` được sửa để chấp nhận 404, và test "Delete user" chuyển sang dùng `newUser`.
(a) Thứ tự chạy thực tế là gì: phần trước `use()` → thân test → phần sau `use()`? Nếu assertion `toBe(204)` fail, phần sau `use()` có chạy không?
(b) Vì sao cách này an toàn hơn comment ở dòng 13, xét đúng 3 trường hợp leak đã nêu trong review?
