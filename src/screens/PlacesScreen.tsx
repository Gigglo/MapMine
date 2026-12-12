import { usePullToRefresh } from "../components/ui/usePullToRefresh";
import { corners } from "../theme/corners";
import { typography } from "../theme/typography";
import { ActionIcon, IconAction } from "../components/ui/IconMotion";
import { memo, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { MapPin, Plus, Search, X } from "lucide-react-native";
import { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button, Chips, Field, Page, useStyles, tap } from "../components/ui/primitives";
import { enterPop } from "../components/ui/motion";
import PlacePanel, { categories, PlaceIcon, type PlaceSelection } from "../features/places/PlacePanel";
import { readPlaceCover, type Place } from "../database/repository";
import { placeThumbnail } from "../features/places/placeThumbnail";
import MemoryImage from "../features/places/MemoryImage";
import { report, updatePreferences, useSession } from "../store/session";
import { interfaceEggs } from "../features/easterEggs/catalog";
import { discoverEgg } from "../features/easterEggs/discovery";
import { useColors, themedStyles } from "../theme/useTheme";

const filters = ["All", ...categories] as const;

const PlacePreview = memo(function PlacePreview({ place }: { place: Place }) {
  const local = useLocalStyles();
  const [cover, setCover] = useState<string>();
  const photoScale = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const photoMotion = useAnimatedStyle(() => ({ transform: [{ scale: photoScale.get() }] }));
  useEffect(() => {
    let active = true;
    if (place.hasPhoto) void readPlaceCover(place.id).then(async image => {
      if (!active || !image) return;
      const preview = await placeThumbnail(image).catch(() => image);
      if (active) setCover(preview);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [place]);
  const icon = <PlaceIcon icon={place.icon} size={34} />;
  return <View style={local.cover}>
    {place.hasPhoto && cover ? <Animated.View style={[local.thumbnail, photoMotion]}>
      <MemoryImage jpeg={cover} style={local.thumbnail} resizeMode="cover" fallback={<View style={local.photoFallback}>{icon}</View>}
        fadeDuration={0} onLoad={() => {
          if (reduceMotion) return;
          photoScale.set(1.045);
          photoScale.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
        }} />
    </Animated.View> : icon}
  </View>;
});

export default function PlacesScreen({ onSheetBack, onShowMap }: { onSheetBack?: () => void; onShowMap?: () => void } = {}) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const reduceMotion = useReducedMotion();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = width >= 640 ? 3 : 2;
  const pull = usePullToRefresh(undefined, onSheetBack ? 0 : top);
  const Gallery = onSheetBack ? BottomSheetFlatList : FlatList;
  const back = onSheetBack ?? (() => router.navigate("/"));
  const showMap = onShowMap ?? back;
  const places = useSession(state => state.places);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof filters)[number]>("All");
  const [selection, setSelection] = useState<PlaceSelection | null>(null);
  const filtered = places.filter(place => (category === "All" || place.category === category) &&
    [place.name, place.category, place.notes].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  const header = <View style={local.galleryHeader}>
    <Page title="Saved places" onTitleLongPress={() => void discoverEgg(interfaceEggs.places)} embedded onBack={back}
      action={<Button label="Add" icon={Plus} onPress={() => {
        const fix = useSession.getState().fix;
        if (fix) setSelection({ point: fix });
        else showMap();
      }} />} />
    <View style={local.search}>
      <Search size={17} color={colors.textSecondary} />
      <Field value={query} onChangeText={setQuery} placeholder="Search places" accessibilityLabel="Search places"
        returnKeyType="search" style={local.searchInput} />
      {query.length > 0 && <IconAction accessibilityRole="button" accessibilityLabel="Clear search"
        onPress={() => setQuery("")} style={local.clear}><ActionIcon><X size={17} color={colors.textSecondary} /></ActionIcon></IconAction>}
    </View>
    <Chips items={filters} selected={category} onChange={setCategory} horizontal />
  </View>;

  return <>
    <Gallery {...pull} key={columns} data={filtered} numColumns={columns} keyExtractor={place => String(place.id)}
      keyboardShouldPersistTaps="handled" style={[styles.flex, !onSheetBack && styles.page]}
      contentContainerStyle={[local.gallery, !onSheetBack && { paddingTop: top + 12, paddingBottom: bottom + 24 }]}
      columnWrapperStyle={local.galleryRow} ListHeaderComponent={header}
      renderItem={({ item: place }) => <IconAction accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${place.category}`}
        style={({ pressed }) => [local.place, columns === 3 ? local.third : local.half, pressed && styles.dim]}
        onPress={() => { tap(); setSelection({ point: place, place }); }}>
        <PlacePreview place={place} />
        <View style={local.caption}>
          <Text numberOfLines={2} style={local.placeName}>{place.name}</Text>
          <Text numberOfLines={1} style={styles.secondary}>{place.category}</Text>
        </View>
      </IconAction>}
      ListEmptyComponent={<Animated.View key={places.length ? "no-matches" : "no-places"} style={local.empty}
        entering={reduceMotion ? undefined : enterPop}>
        <MapPin size={25} color={colors.textSecondary} />
        <Text style={styles.heading}>{places.length ? "No matching places" : "Make the map yours"}</Text>
        <Text style={styles.secondary}>{places.length ? "Try a different search or category." : "Long-press a point on the map or save your current location."}</Text>
        {!places.length && <Button label="Open map" onPress={showMap} />}
      </Animated.View>} />
    {selection && <PlacePanel selection={selection} onClose={() => setSelection(null)} onMap={place => {
      setSelection(null);
      useSession.setState({ target: place, following: false });
      const mode = useSession.getState().preferences.mode;
      if (mode === "heatmap" || mode === "normal") void updatePreferences({ mode: "places" }).catch(report);
      showMap();
    }} />}
  </>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", paddingLeft: 13, backgroundColor: colors.elevated,
    borderRadius: corners.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  searchInput: { flex: 1, backgroundColor: "transparent", paddingHorizontal: 10 },
  clear: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  gallery: { paddingHorizontal: 16, paddingBottom: 24 },
  galleryHeader: { gap: 12, marginBottom: 18 },
  galleryRow: { gap: 8, marginBottom: 12 },
  place: { flex: 1, minWidth: 0, overflow: "hidden", borderRadius: corners.surface, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  half: { maxWidth: "49%" },
  third: { maxWidth: "32.7%" },
  thumbnail: { width: "100%", height: "100%" },
  photoFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  cover: { aspectRatio: 1, overflow: "hidden", backgroundColor: colors.elevated, alignItems: "center", justifyContent: "center" },
  caption: { paddingHorizontal: 10, paddingVertical: 8 },
  placeName: { ...typography.label, fontWeight: "600", color: colors.text },
  empty: { alignItems: "flex-start", gap: 10, backgroundColor: colors.surface, borderRadius: corners.surface, padding: 18,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
}));
