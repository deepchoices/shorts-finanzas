import { Composition } from "remotion";
import { ShortVideo } from "./ShortVideo";
import { ShortVideoPropsSchema } from "./types";
import marca from "../../marca/brand.json";
import limpio from "../../marca/presets/limpio.json";

export const Root: React.FC = () => (
  <Composition
    id="ShortVideo"
    component={ShortVideo}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={30 * 10}
    schema={ShortVideoPropsSchema}
    defaultProps={{
      clipSrc: "",
      captions: [
        { text: " Así", startMs: 300, endMs: 600 },
        { text: " se", startMs: 600, endMs: 800 },
        { text: " ven", startMs: 800, endMs: 1100 },
        { text: " los", startMs: 1100, endMs: 1300 },
        { text: " subtítulos", startMs: 1300, endMs: 2000 },
        { text: " de", startMs: 2000, endMs: 2200 },
        { text: " la", startMs: 2200, endMs: 2300 },
        { text: " marca.", startMs: 2300, endMs: 3000 },
      ],
      hookLine1: "Gancho de ejemplo",
      hookLine2: "segunda línea",
      durationInSeconds: 10,
      marca,
      presets: [limpio],
    }}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil(props.durationInSeconds * 30) })}
  />
);
