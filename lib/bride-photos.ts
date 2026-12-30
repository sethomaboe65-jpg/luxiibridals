/**
 * Photos used around the site until the owner adds her own.
 *
 * To use your own photo: put it in the folder public/brides (for example
 * public/brides/ama.jpg) and change src to '/brides/ama.jpg'.
 * Only use pictures you took or may use, of brides who agreed to be shown.
 *
 * The starting photos are free stock pictures from unsplash.com, chosen because
 * nobody's face can be recognised. They do not show Luxii Bridals pieces.
 */
export type Photo = { src: string; alt: string };
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}`;

const hair = { src: unsplash('1542764824-4cdbd6c92dbe'), alt: 'A bride seen from behind at a window, with an ornament in her hair' };
const bouquet = { src: unsplash('1701714252811-5683e8680a62'), alt: 'A bride in white holding a large bouquet of flowers' };
const party = { src: unsplash('1495380802461-f7ca08f6595e'), alt: 'Bridesmaids seen from behind in matching dresses' };
const lace = { src: unsplash('1627012898015-aa708e5c53ee'), alt: 'White floral lace' };

/** Behind the words at the top of the home page. Two or more fade from one to the next. */
export const heroPhotos: Photo[] = [hair, bouquet, party];
/** Beside the story, until a photo is added in Admin > Pages and policies. */
export const storyPhoto: Photo = bouquet;
/** Behind "Photo coming soon" on products without a photo. */
export const texturePhoto: Photo = lace;
/** On the moving board, chosen by where the promo's button goes. */
export const promoPhoto = (link: string): Photo =>
  link.includes('bridal-fans') ? lace : link.includes('bridesmaids') ? party : link.includes('category=') ? hair : bouquet;
