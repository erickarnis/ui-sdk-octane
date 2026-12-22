/** @jsxImportSource octane */
import { useState } from "octane"
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "../../src/components/stepper"

export function StepperPage() {
  const [step, setStep] = useState("review")
  return (
    <main id="page-stepper">
      <section id="linear">
        <Stepper id="stepper" defaultValue="account">
          <StepperList aria-label="Checkout">
            <StepperItem value="account">
              <StepperTrigger>
                <StepperIndicator>1</StepperIndicator>
                <StepperTitle>Account</StepperTitle>
                <StepperDescription>Create your login</StepperDescription>
              </StepperTrigger>
              <StepperSeparator />
            </StepperItem>
            <StepperItem value="shipping">
              <StepperTrigger>
                <StepperIndicator>2</StepperIndicator>
                <StepperTitle>Shipping</StepperTitle>
              </StepperTrigger>
              <StepperSeparator />
            </StepperItem>
            <StepperItem value="confirm">
              <StepperTrigger>
                <StepperIndicator>3</StepperIndicator>
                <StepperTitle>Confirm</StepperTitle>
              </StepperTrigger>
            </StepperItem>
          </StepperList>
          <StepperPanel value="account">Account form</StepperPanel>
          <StepperPanel value="shipping">Shipping form</StepperPanel>
          <StepperPanel value="confirm">Confirm order</StepperPanel>
          <StepperPrevious id="stepper-prev">Back</StepperPrevious>
          <StepperNext id="stepper-next">Continue</StepperNext>
        </Stepper>
      </section>
      <section id="controlled">
        <Stepper
          id="cstepper"
          value={step}
          onValueChange={(next) => setStep(next ?? "draft")}
          linear={false}
        >
          <StepperList aria-label="Non-linear">
            <StepperItem value="draft">
              <StepperTrigger>
                <StepperTitle>Draft</StepperTitle>
              </StepperTrigger>
            </StepperItem>
            <StepperItem value="review">
              <StepperTrigger>
                <StepperTitle>Review</StepperTitle>
              </StepperTrigger>
            </StepperItem>
            <StepperItem value="publish">
              <StepperTrigger>
                <StepperTitle>Publish</StepperTitle>
              </StepperTrigger>
            </StepperItem>
          </StepperList>
          <StepperPanel value="draft">Draft panel</StepperPanel>
          <StepperPanel value="review">Review panel</StepperPanel>
          <StepperPanel value="publish">Publish panel</StepperPanel>
        </Stepper>
        <output id="cstepper-value">{step}</output>
      </section>
    </main>
  )
}
