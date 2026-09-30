import { DeviceFrame } from "@/components/shell/DeviceFrame";
import { KeyboardFix } from "@/components/shell/KeyboardFix";
import { StatusBar } from "@/components/shell/StatusBar";
import { AppStoreProvider } from "@/lib/store/AppStore";
import "@/components/shell/device-frame.css";

/**
 * Everything a phone shows: the app, its settings and about pages, and the
 * test (/test). One store for the session, inside the device frame on a
 * desktop. The researcher's dashboard (/dashboard) sits outside this group,
 * full width, since it's read on a laptop.
 */
export default function PhoneLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppStoreProvider>
      <DeviceFrame>
        <StatusBar />
        <KeyboardFix />
        {children}
      </DeviceFrame>
    </AppStoreProvider>
  );
}
