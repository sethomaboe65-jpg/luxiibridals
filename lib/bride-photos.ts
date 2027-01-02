/**
 * Luxii Bridals' own photos, used around the site.
 *
 * To add or change one: put it in the folder public/brides, then add it below.
 * "focus" says which part must stay in view when the picture is cropped:
 * the first number is left to right, the second is top to bottom.
 * Only use pictures you may use, of people who agreed to be shown.
 */
export type Photo = { src: string; alt: string; focus?: string };

const turquoiseFan = { src: '/brides/turquoise-fan.jpg', alt: 'A bride in a beaded turquoise gown holding a flower-shaped tulle hand fan', focus: '50% 30%' };
const pinkFan = { src: '/brides/pink-tulle-fan.jpg', alt: 'A bride in a beaded pink gown holding a pink tulle hand fan with purple beading', focus: '50% 22%' };
const fascinator = { src: '/brides/white-fascinator.jpg', alt: 'A smiling bride in white wearing a white floral fascinator with a pearl net veil', focus: '50% 18%' };
const butterflyFan = { src: '/brides/butterfly-fan.jpg', alt: 'A smiling bride in coral kente holding a hand fan with butterflies, jewels and a satin bow', focus: '50% 30%' };
const bouquet = { src: '/brides/lily-bouquet.jpg', alt: 'A couple holding a bouquet of white lilies and orchids, tied with pearls', focus: '50% 45%' };
// Plain lace from unsplash.com, free to use.
const lace = { src: 'https://images.unsplash.com/photo-1627012898015-aa708e5c53ee', alt: 'White floral lace' };

/** Behind the words at the top of the home page. They fade from one to the next. */
export const heroPhotos: Photo[] = [turquoiseFan, fascinator, pinkFan, bouquet];
/** Beside the story, until a photo is added in Admin > Pages and policies. */
export const storyPhoto: Photo = butterflyFan;
/** Behind "Photo coming soon" on products without a photo. */
export const texturePhoto: Photo = lace;
/** On the moving board, chosen by where the promo's button goes. */
export const promoPhoto = (link: string): Photo =>
  link.includes('bridal-fans') ? pinkFan : link.includes('bridesmaids') ? turquoiseFan : link.includes('category=') ? fascinator : bouquet;
