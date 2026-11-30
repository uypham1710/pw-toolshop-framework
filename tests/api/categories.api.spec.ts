import { test, expect } from "../../src/fixtures";

test.describe("Categories API", { tag: ["@api", "@smoke"] }, () => {
  test("GET /categories/tree returns root categories with sub-category arrays", async ({
    categoriesClient,
  }) => {
    const tree = await categoriesClient.getCategoryTree();

    expect(tree.length).toBeGreaterThan(0);

    for (const root of tree) {
      expect(root).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        slug: expect.any(String),
        parent_id: null,
        sub_categories: expect.any(Array),
      });
    }
  });

  test("GET /categories/tree sub-categories reference their parent", async ({
    categoriesClient,
  }) => {
    const tree = await categoriesClient.getCategoryTree();
    const parentsWithChildren = tree.filter(
      (parent) => parent.sub_categories.length > 0,
    );

    expect(parentsWithChildren.length).toBeGreaterThan(0);

    for (const parent of parentsWithChildren) {
      for (const child of parent.sub_categories) {
        expect(
          child.parent_id,
          `Sub-category "${child.name}" should reference parent "${parent.name}"`,
        ).toBe(parent.id);
      }
    }
  });
});
