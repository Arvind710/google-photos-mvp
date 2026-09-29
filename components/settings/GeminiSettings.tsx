"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/icons";
import { ConsentSheet } from "@/components/search/AskParts";
import { useApp } from "@/lib/store/AppStore";
import { SettingsPage } from "./SettingsPage";
import { Switch } from "./Switch";

/**
 * "Gemini features in Photos" (capture §8, 12f–h), where the real "Ask
 * Photos" switch lives. The prototype adds ONE row directly beneath it:
 * "Pinpoint · Labs" (D28). Ask Photos really switches Ask mode (first
 * switch-on shows the consent sheet, as in search); Pinpoint switches the
 * version. The other switches are drawn as captured and change nothing.
 */
export function GeminiSettings() {
  const { ask, askConsented, setAsk, version, setVersion } = useApp();
  const [consent, setConsent] = useState(false);
  return (
    <SettingsPage title="Gemini features in Photos" back="/settings/preferences" inline>
      <Row title="Use Gemini in Photos" switchEl={<Switch on label="Use Gemini in Photos" inert />}>
        <p className="mt-[12px]">Google&apos;s Gemini models help you to unlock a deeper understanding of your photos and videos, bringing you more helpful features.</p>
        <p className="mt-[18px]">
          Learn more with the <span data-inert className="underline">Gemini features in Photos Privacy Notice</span>.
        </p>
      </Row>
      <hr className="my-[16px] border-divider/70" />
      <Row title="Ask Photos" switchEl={<Switch on={ask} label="Ask Photos" onChange={(on) => (!on ? setAsk(false) : askConsented ? setAsk(true) : setConsent(true))} testId="switch-ask" />}>
        Search, edit and more with help from Gemini
      </Row>
      <div data-testid="pinpoint-row">
        <Row
          title={
            <>
              Pinpoint <span className="ml-[4px] rounded-full bg-tonal px-[8px] py-[1px] align-[2px] text-[12px] text-on-tonal">Labs</span>
            </>
          }
          switchEl={<Switch on={version === "pinpoint"} label="Pinpoint" onChange={(on) => setVersion(on ? "pinpoint" : "today")} testId="switch-pinpoint" />}
        >
          Help finding photos you only partly remember
        </Row>
      </div>
      <Row title="Gemini-powered memories" switchEl={<Switch on label="Gemini-powered memories" inert />}>
        Get recap memories narrated by Gemini
      </Row>
      <Row title="Help me title" switchEl={<Switch on label="Help me title" inert />}>
        See title suggestions for your memories
      </Row>
      <hr className="my-[16px] border-divider/70" />
      <div data-inert className="flex items-center py-[14px]">
        <div className="flex-1">
          <p className="text-[17px] text-text-primary">Remember List</p>
          <p className="mt-[4px] text-[15px] text-text-secondary">Control what data we use for personalisation</p>
        </div>
        <ChevronRightIcon size={24} />
      </div>
      <Row title="Allow us to access your queries" switchEl={<Switch on={false} label="Allow us to access your queries" inert />}>
        Help improve Gemini features in Photos
      </Row>
      {consent && <ConsentSheet onClose={() => setConsent(false)} />}
    </SettingsPage>
  );
}

function Row({ title, switchEl, children }: { title: React.ReactNode; switchEl: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="py-[14px]">
      <div className="flex items-start gap-[16px]">
        <div className="min-w-0 flex-1">
          <p className="text-[17px] leading-[22px] text-text-primary">{title}</p>
          <div className="mt-[4px] text-[15px] leading-[21px] text-text-secondary">{children}</div>
        </div>
        <div className="pt-[6px]">{switchEl}</div>
      </div>
    </div>
  );
}
