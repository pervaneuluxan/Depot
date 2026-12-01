// Every product category is a "room" with its own colour (see the --room
// tokens in styles/global.css). Pieces wear the colour of their first room.

export const ROOM_SLUGS = ['seating', 'tables', 'lighting', 'tableware', 'decor'];

/** The room slug for a product, or undefined for an uncategorised piece. */
export const roomOf = (item) => item?.categories?.find((c) => ROOM_SLUGS.includes(c.slug))?.slug;

/** Hero slides cycle through the rooms in order. */
export const roomAt = (index) => ROOM_SLUGS[index % ROOM_SLUGS.length];
