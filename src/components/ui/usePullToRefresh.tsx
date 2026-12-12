import { useCallback, useRef, useState } from "react";
import { RefreshControl } from "react-native";
import { refresh, report } from "../../store/session";
import { useColors } from "../../theme/useTheme";

const reloadData = () => refresh(true);

export function usePullToRefresh(load: () => Promise<void> = reloadData, offset = 0) {
  const colors = useColors();
  const pending = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setRefreshing(true);
    try {
      await load();
    } catch (error) {
      report(error);
    } finally {
      pending.current = false;
      setRefreshing(false);
    }
  }, [load]);

  // Android bottom sheets use onRefresh to coordinate the pan gesture.
  // Plain ScrollViews and iOS sheets use the native control directly.
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={onRefresh}
    progressViewOffset={offset} tintColor={colors.text} colors={[colors.text]}
    progressBackgroundColor={colors.surface} />;
  return { refreshing, onRefresh, refreshControl };
}
