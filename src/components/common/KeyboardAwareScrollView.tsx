/**
 * ScrollView that keeps the focused text input above the on-screen keyboard.
 * Use it for every screen that has input fields.
 *
 * `KeyboardAvoidingView` and Android's window resize are not reliable with
 * edge-to-edge layouts, so this measures how much of the view the keyboard
 * covers, shrinks the scroll area by that amount and scrolls the field into it.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps } from 'react-native';

/** Space left between the focused field and the keyboard. */
const FIELD_MARGIN = 24;
/** Lets the new padding lay out before the field is measured. */
const LAYOUT_DELAY_MS = 100;

export function KeyboardAwareScrollView({
  children,
  onScroll,
  onContentSizeChange,
  ...props
}: ScrollViewProps) {
  const containerRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const offsetRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [overlap, setOverlap] = useState(0);

  const revealFocusedInput = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const keyboard = Keyboard.metrics();
      const input = TextInput.State.currentlyFocusedInput();
      if (!keyboard || !input) return;

      input.measureInWindow((_x, y, _width, height) => {
        const hidden = y + height + FIELD_MARGIN - keyboard.screenY;
        if (hidden > 0) {
          scrollRef.current?.scrollTo({ y: offsetRef.current + hidden, animated: true });
        }
      });
    }, LAYOUT_DELAY_MS);
  }, []);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      containerRef.current?.measureInWindow((_x, y, _width, height) => {
        setOverlap(Math.max(0, y + height - event.endCoordinates.screenY));
        revealFocusedInput();
      });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOverlap(0));

    return () => {
      shown.remove();
      hidden.remove();
      clearTimeout(timerRef.current);
    };
  }, [revealFocusedInput]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = event.nativeEvent.contentOffset.y;
    onScroll?.(event);
  };

  return (
    // `onFocus` bubbles up from the inputs: it covers moving between fields while the keyboard is open.
    <View
      ref={containerRef}
      collapsable={false}
      onFocus={revealFocusedInput}
      style={[styles.container, { paddingBottom: overlap }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...props}
        ref={scrollRef}
        onScroll={handleScroll}
        onContentSizeChange={(width, height) => {
          onContentSizeChange?.(width, height);
          // A multiline field grows as the user types.
          revealFocusedInput();
        }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
