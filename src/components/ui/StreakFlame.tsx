import { useId } from "react";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { useColors, useLightTheme } from "../../theme/useTheme";

export default function StreakFlame({ active, size = 20 }: { active: boolean; size?: number }) {
  const id = useId();
  const light = useLightTheme();
  const colors = useColors();
  const gradient = `streak-flame-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    {active && <Defs>
      <LinearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="8" y1="2" x2="15" y2="22">
        <Stop offset="0%" stopColor={light ? "#A55E00" : "#FFD17A"} />
        <Stop offset="55%" stopColor={light ? "#BD4D12" : "#FF9857"} />
        <Stop offset="100%" stopColor={light ? "#A72D28" : "#F16957"} />
      </LinearGradient>
    </Defs>}
    <Path d="M12 22c-4.1 0-7-2.8-7-6.5 0-2.8 1.5-4.8 3.4-6.4-.2 1.8.4 3 1.5 3.5C12 10.2 13.1 6.8 12.6 2 16.5 5 19 9.3 19 14.2c0 4.7-2.9 7.8-7 7.8ZM9.5 18.2c0-1.5 1-2.8 2.7-4.3 1.6 1.5 2.6 2.8 2.6 4.3a2.65 2.65 0 0 1-5.3 0Z"
      fill={active ? `url(#${gradient})` : colors.textMuted} fillRule="evenodd" />
  </Svg>;
}
