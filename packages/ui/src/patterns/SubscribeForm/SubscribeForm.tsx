/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";
import type { SubscribeFormProps } from "./form.ts";
import SubscribeFormIsland from "./SubscribeForm.island.tsx";

export {
  isEmailAddress,
  type SubscribeAnswer,
  type SubscribeFormProps,
  type SubscribeState,
} from "./form.ts";

export function SubscribeForm(props: SubscribeFormProps): JSX.Element {
  const { answer, ...rest } = props;
  if (answer?.kind !== "sent") {
    return <SubscribeFormIsland {...rest} {...(answer === undefined ? {} : { answer })} />;
  }
  return (
    <div class="SubscribeForm" data-state="sent">
      <p class="SubscribeForm-label">{props.label}</p>
      <div class="SubscribeForm-sent">
        <Mascot mascot="breaker" pose="flying" />
        <p class="SubscribeForm-sent-text" role="status" tabindex={-1} autofocus>
          <strong>{answer.title}</strong> {answer.text}
        </p>
      </div>
      <Button size="small" href={answer.again.href}>
        {answer.again.text}
      </Button>
    </div>
  );
}
