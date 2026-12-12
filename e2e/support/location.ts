import { expect, type Page } from "@playwright/test";

type PickerMessages = {
  location: {
    picker: { label: string; inMalaysia: string; searchCountry: string };
  };
};

/**
 * Picks a place with the location picker (spec 0019). `place` is the row's
 * name in the page language. Without `query` it is a Malaysian state, picked
 * from the short list with the tick on. With `query` it is a country: the tick
 * goes off, the search takes the query, and the matching row is picked.
 */
export async function pickPlace(
  page: Page,
  messages: PickerMessages,
  place: string,
  query?: string,
) {
  const country = query !== undefined;
  const tick = page.getByRole("checkbox", {
    name: messages.location.picker.inMalaysia,
  });
  await tick.setChecked(!country);

  const trigger = page.getByRole("button", {
    name: messages.location.picker.label,
  });
  await trigger.click();
  if (country) {
    const search = page.getByRole("combobox", {
      name: messages.location.picker.searchCountry,
    });
    await expect(search).toBeFocused();
    await search.fill(query);
  }
  await page.getByRole("option", { name: place, exact: true }).click();
  await expect(trigger).toContainText(place);
}
