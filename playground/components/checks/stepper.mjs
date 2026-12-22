export default async function stepper(t) {
  const trigger = "#stepper [data-slot=stepper-trigger]"
  const panel = "#stepper [data-slot=stepper-panel]"

  t.eq("starts on the first step", await t.attrs(trigger, "aria-current"), "step,,")
  t.eq("shows the first panel", await t.text(panel), "Account form")
  t.eq("previous is disabled on the first step", await t.attr("#stepper-prev", "aria-disabled"), "true")
  t.eq("third step is blocked while linear", await t.attr(`${trigger}:nth-of-type(1)`, "aria-current"), "step")

  await t.page.locator("#stepper-next").click()
  t.eq("next moves to the second step", await t.attrs(trigger, "aria-current"), ",step,")
  t.eq("shows the second panel", await t.text(panel), "Shipping form")

  await t.page.locator("#stepper-next").click()
  t.eq("next moves to the third step", await t.attrs(trigger, "aria-current"), ",,step")
  t.eq("shows the third panel", await t.text(panel), "Confirm order")
  t.eq("next is disabled on the last step", await t.attr("#stepper-next", "aria-disabled"), "true")

  await t.page.locator("#stepper-prev").click()
  t.eq("previous steps back", await t.attrs(trigger, "aria-current"), ",step,")

  const ctrigger = "#cstepper [data-slot=stepper-trigger]"
  t.eq("controlled: starts on review", await t.attrs(ctrigger, "aria-current"), ",step,")
  await t.page.locator(ctrigger).nth(2).click()
  t.eq("controlled: clicking publish moves to it", await t.text("#cstepper-value"), "publish")
  t.eq("controlled: aria-current follows", await t.attrs(ctrigger, "aria-current"), ",,step")
}
