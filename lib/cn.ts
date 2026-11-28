import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/* tailwind-merge has to know the Align UI type scale, or it treats
   text-label-sm and text-text-sub-600 as the same group and drops one. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'title-h5',
            'label-lg',
            'label-md',
            'label-sm',
            'label-xs',
            'paragraph-md',
            'paragraph-sm',
            'paragraph-xs',
            'subheading-xs',
            'subheading-2xs',
          ],
        },
      ],
      shadow: [{ shadow: ['regular-xs', 'regular-sm', 'custom-md'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
