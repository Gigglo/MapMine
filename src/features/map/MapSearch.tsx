import { corners } from "../../theme/corners";
import { typography } from "../../theme/typography";
import { ActionIcon, IconAction } from "../../components/ui/IconMotion";
import { memo, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Landmark as LandmarkIcon, MapPin, Search, X } from "lucide-react-native";
import { useStyles, tap } from "../../components/ui/primitives";
import { Surface } from "../../components/ui/Surface";
import { useButtonSurfaces } from "../../components/ui/ButtonSurface";
import type { Place } from "../../database/repository";
import { landmarks, type Landmark } from "../landmarks/catalog";
import { searchIndiaLandmarks } from "../landmarks/indiaCatalog";
import { PlaceIcon } from "../places/PlacePanel";
import type { Point } from "../exploration/engine";
import { formatCoordinates, parseCoordinates } from "./coordinates";
import { eggForSearch } from "../easterEggs/catalog";
import { discoverEgg } from "../easterEggs/discovery";
import { useColors, themedStyles } from "../../theme/useTheme";

const searchSpring = { stiffness: 380, damping: 27, mass: 0.8, reduceMotion: ReduceMotion.System };

function openResults() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: -10 }] },
    animations: { transform: [{ translateY: withSpring(0, searchSpring) }] },
  };
}

function closeResults() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 0 }] },
    animations: { transform: [{ translateY: withTiming(-8, { duration: 100, reduceMotion: ReduceMotion.System }) }] },
  };
}

export default memo(function MapSearch({ places, onPlace, onLandmark, onPoint }: {
  places: Place[]; onPlace: (place: Place) => void; onLandmark: (landmark: Landmark) => void; onPoint: (point: Point) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const buttons = useButtonSurfaces();
  const reducedMotion = useReducedMotion();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const focusProgress = useSharedValue(0);
  const [results, setResults] = useState<{ query: string; places: Landmark[]; failed: boolean } | null>(null);
  const point = parseCoordinates(query);
  const egg = eggForSearch(query);
  const isCoordinate = Boolean(point);
  const term = query.trim().toLowerCase();
  const saved = useMemo(() => (term
    ? places.filter(place => place.name.toLowerCase().includes(term) || place.category.toLowerCase().includes(term))
    : places).slice(0, 5), [places, term]);
  const world = useMemo(() => term.length >= 2
    ? landmarks.filter(place => place.name.toLowerCase().includes(term)).slice(0, 5) : [], [term]);
  const india = results?.query === term ? results.places : [];
  const publicResults = [...world, ...india].slice(0, 12);
  const searchIconMotion = useAnimatedStyle(() => {
    const progress = focusProgress.get();
    return { transform: [{ scale: 1 + 0.1 * progress }, { rotate: `${-12 * progress}deg` }] };
  });

  useEffect(() => {
    focusProgress.set(withSpring(focused ? 1 : 0, searchSpring));
  }, [focusProgress, focused]);

  useEffect(() => {
    if (!focused || isCoordinate || term.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      searchIndiaLandmarks(term).then(places => {
        if (active) setResults({ query: term, places, failed: false });
      }).catch(() => {
        if (active) setResults({ query: term, places: [], failed: true });
      });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [focused, isCoordinate, term]);

  function select(callback: () => void) {
    tap();
    input.current?.blur();
    setFocused(false);
    Keyboard.dismiss();
    callback();
  }

  function submit() {
    if (point) select(() => onPoint(point));
    else if (saved[0]) select(() => onPlace(saved[0]));
    else if (publicResults[0]) select(() => onLandmark(publicResults[0]));
    else if (egg) select(() => void discoverEgg(egg, true));
  }

  return <View style={local.container} collapsable={false}>
    <Surface style={[local.field, focused && local.focused]}>
      <Animated.View pointerEvents="none" style={reducedMotion ? undefined : searchIconMotion}>
        <Search size={17} color={focused ? colors.text : colors.textSecondary} />
      </Animated.View>
      <TextInput ref={input} value={query} onChangeText={setQuery} maxLength={90}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={submit}
        submitBehavior="submit" returnKeyType="search" autoCorrect={false} autoCapitalize="none"
        accessibilityLabel="Search places or coordinates" placeholder="Search the map"
        placeholderTextColor={colors.textSecondary} style={local.input} />
      {query.length > 0 && <IconAction onPress={() => { setQuery(""); input.current?.focus(); }}
        accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} style={local.clear}>
        <ActionIcon><X color={colors.textSecondary} size={15} /></ActionIcon>
      </IconAction>}
    </Surface>
    {focused && (term.length > 0 || saved.length > 0) && <Animated.View style={local.resultsPosition}
      entering={reducedMotion ? undefined : openResults} exiting={reducedMotion ? undefined : closeResults}>
      <Surface style={local.results}>
      <ScrollView keyboardShouldPersistTaps="always">
      {point ? <IconAction accessibilityRole="button" onPress={() => select(() => onPoint(point))} style={local.result}>
        <ActionIcon><MapPin size={18} color={colors.text} /></ActionIcon>
        <View style={styles.flex}><Text style={styles.text}>Show coordinates on map</Text>
          <Text style={styles.secondary}>{formatCoordinates(point)}</Text></View>
      </IconAction> : <>
      {saved.length > 0 && <View style={local.shortcuts}>
        {saved.map(place => <Pressable key={place.id} accessibilityRole="button" accessibilityLabel={`Show ${place.name} on map`}
          onPress={() => select(() => onPlace(place))}
          style={({ pressed }) => [local.shortcut, buttons.compact, pressed && buttons.pressed,
            pressed && !reducedMotion && local.shortcutPressed]}>
          <PlaceIcon icon={place.icon} />
        </Pressable>)}
      </View>}
      {publicResults.map(place => <IconAction key={place.id} accessibilityRole="button"
        onPress={() => select(() => onLandmark(place))} style={local.result}>
        <ActionIcon><LandmarkIcon size={17} color={colors.textSecondary} /></ActionIcon>
        <View style={styles.flex}><Text numberOfLines={1} style={styles.text}>{place.name}</Text>
          <Text style={styles.secondary}>{place.category}</Text></View>
      </IconAction>)}
      {egg && <IconAction accessibilityRole="button" onPress={() => select(() => void discoverEgg(egg, true))} style={local.result}>
        <ActionIcon><Search size={17} color={colors.textSecondary} /></ActionIcon>
        <Text style={styles.text}>Follow this lead</Text>
      </IconAction>}
      {!egg && !saved.length && !publicResults.length && <Text style={[styles.secondary, local.message]}>
        {term.length < 2 ? "Enter at least two characters." : results?.query !== term ? "Searching…" :
          results.failed ? "The location catalog could not be opened." : "No matching places."}
      </Text>}
      </>}
      </ScrollView>
      </Surface>
    </Animated.View>}
  </View>;
});

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  container: { flex: 1 },
  field: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 9, paddingHorizontal: 13,
    borderRadius: corners.surface },
  focused: { borderColor: colors.textSecondary },
  input: { flex: 1, color: colors.text, ...typography.label, paddingVertical: 0, minHeight: 44 },
  clear: { minWidth: 32, minHeight: 44, alignItems: "center", justifyContent: "center" },
  resultsPosition: { marginTop: 6, zIndex: 10 },
  results: { maxHeight: 239, borderRadius: corners.surface, elevation: 8 },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 5, padding: 8 },
  shortcut: { width: 44, height: 44, borderRadius: corners.control, justifyContent: "center", alignItems: "center" },
  shortcutPressed: { transform: [{ translateY: 2 }] },
  result: { minHeight: 48, flexDirection: "row", alignItems: "center", paddingVertical: 6, paddingHorizontal: 12, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  message: { padding: 12 },
}));
