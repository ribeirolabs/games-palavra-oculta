import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { useTvConnected, useTvHeartbeat } from "./presence";

const meta: Meta = { title: "TV/Presence" };
export default meta;

function TvTab() {
  useTvHeartbeat();
  const [beat, setBeat] = useState<string | null>(null);
  useEffect(() => {
    const read = () =>
      setBeat(localStorage.getItem("palavra-oculta:tv-heartbeat"));
    read();
    const id = setInterval(read, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <p>
      Last beat: {beat ? new Date(Number(beat)).toLocaleTimeString() : "none"}
    </p>
  );
}

function Status() {
  const connected = useTvConnected();
  return (
    <p style={{ color: connected ? "green" : "red" }}>
      {connected ? "connected" : "disconnected"}
    </p>
  );
}

export const TvTabStory: StoryObj = { name: "Tv tab", render: () => <TvTab /> };
export const StatusStory: StoryObj = {
  name: "Status",
  render: () => <Status />,
};
