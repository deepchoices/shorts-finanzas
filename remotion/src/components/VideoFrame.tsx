import { AbsoluteFill, OffthreadVideo } from "remotion";

// El clip ya llega recortado a 9:16 desde pipeline/preparar.py
export const VideoFrame: React.FC<{ clipSrc: string }> = ({ clipSrc }) =>
  clipSrc ? (
    <AbsoluteFill>
      <OffthreadVideo src={clipSrc} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
  ) : null;
