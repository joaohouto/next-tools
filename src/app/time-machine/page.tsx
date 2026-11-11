import { Metadata } from "next";
import { PAGE_LIST } from "@/config/page-list";
import { TimeMachine } from "./TimeMachine";

const pageData = PAGE_LIST.find((page) => page.path === "/time-machine");

export const metadata: Metadata = {
  title: pageData?.title ?? "Máquina do Tempo",
  description:
    pageData?.description ??
    "Console retrofuturista de viagem temporal com instrumentos analógicos e falhas catastróficas.",
};

export default function TimeMachinePage() {
  return <TimeMachine />;
}
