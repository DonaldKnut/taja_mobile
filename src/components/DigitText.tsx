import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

type Props = Omit<TextProps, 'children'> & {
  /** Plain string; digit runs use {@link digit.regular}. */
  children: string;
  /** Ramillas / UI style for non-digit segments */
  style?: TextStyle;
  /** Extra style applied only to [0-9] runs */
  digitStyle?: TextStyle;
};

/**
 * Renders text with Ramillas **Medium/Regular** for digit runs when you want a subtle contrast;
 * otherwise matches surrounding `style`.
 */
export function DigitText({ children, style, digitStyle, ...rest }: Props) {
  const parts = String(children).split(/(\d+)/);
  return (
    <Text style={style} {...rest}>
      {parts.map((part, i) =>
        /^\d+$/.test(part) ? (
          <Text key={i} style={[style, digitStyle]}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}
