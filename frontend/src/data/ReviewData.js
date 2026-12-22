// src/data/ReviewData.js

// ✅ Import all images statically
import review1 from "../assets/reviews/1.jpg";
import review2 from "../assets/reviews/2.jpg";
import review3 from "../assets/reviews/3.jpg";
import review4 from "../assets/reviews/4.jpg";
import review5 from "../assets/reviews/5.jpg";
import review6 from "../assets/reviews/6.jpg";
import review7 from "../assets/reviews/7.jpg";
import review8 from "../assets/reviews/8.jpg";
import review9 from "../assets/reviews/9.jpg";
import review10 from "../assets/reviews/10.jpg";
import review11 from "../assets/reviews/11.jpg";
import review12 from "../assets/reviews/12.jpg";

// Put images in an array
const images = [
  review1, review2, review3, review4,
  review5, review6, review7, review8,
  review9, review10, review11, review12
];

// Names and emails for reviewers
const reviewers = [
  { name: "Phyo Myat Htoo Sint", email: "2022-miit-cse-023@gmail.com" },
  { name: "Ingyin May", email: "2022-miit-cse-016@gmail.com" },
  { name: "Hnin Ei Shwe Yee", email: "2022-miit-ece-016@gmail.com" },
  { name: "Emma Stone", email: "emma@example.com" },
  { name: "Chris Paul", email: "chris@example.com" },
  { name: "Sophia Lee", email: "sophia@example.com" },
  { name: "Daniel Ray", email: "daniel@example.com" },
  { name: "Sarah Kim", email: "sarah@example.com" },
  { name: "Michael Ross", email: "michael@example.com" },
  { name: "Linda Park", email: "linda@example.com" },
  { name: "Alex Brown", email: "alex@example.com" },
  { name: "Nancy Drew", email: "nancy@example.com" }
];

// Realistic travel agency review texts
const reviewTexts = [
  "Amazing experience! Golden Land Myanmar made our trip effortless and unforgettable. Highly recommend!",
  "The guides were knowledgeable and friendly. Every day was full of adventure and beauty. A+ service!",
  "Perfect itinerary and well-organized tours. I felt safe and well taken care of throughout the trip.",
  "Golden Land Myanmar showed me the hidden gems of the country. Incredible memories!",
  "Excellent customer service and fantastic local guides. Definitely booking again next year!",
  "The best way to explore Myanmar! Comfortable transport, amazing hotels, and unforgettable experiences.",
  "From pagodas to local markets, everything was seamless. Highly recommend Golden Land Myanmar!",
  "Friendly staff, well-planned routes, and breathtaking sights. I couldn’t ask for a better trip.",
  "Our guide made the tour so enjoyable. I learned a lot about Myanmar’s culture and history!",
  "Amazing service and friendly staff. Golden Land Myanmar truly made our vacation stress-free and fun.",
  "Every detail was taken care of. The tours, food, and accommodations exceeded my expectations.",
  "A perfect travel experience! Highly recommend to anyone wanting to explore Myanmar with ease."
];

// Build final ReviewData array
const ReviewData = reviewers.map((reviewer, index) => ({
  id: index + 1,
  name: reviewer.name,
  email: reviewer.email,
  image: images[index],     // matches imported image
  text: reviewTexts[index]  // matches realistic review text
}));

export default ReviewData;
