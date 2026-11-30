// 실제 사진·영상 (무료 라이선스: Pexels License, Mixkit Free License)
// `npm run media` 를 한 번 실행하면 public/media 에 내려받아 사이트 안에서 불러옵니다(인터넷이 끊겨도 표시).
// 내려받지 않은 파일은 원래 주소에서 불러옵니다.
import LOCAL from "./media-local.json";
const local = (url) => (LOCAL[url] ? `${import.meta.env.BASE_URL}${LOCAL[url]}` : url);
const px = (path, w = 1600) => local(`https://images.pexels.com/photos/${path}?auto=compress&cs=tinysrgb&w=${w}`);

export const SPORT_PHOTOS = {
  수영: [
    { src: px("8028682/pexels-photo-8028682.jpeg"), alt: "실내 수영장 레인에서 자유형으로 헤엄치는 사람들" },
    { src: px("18353095/pexels-photo-18353095/free-photo-of-man-swimming-in-pool.jpeg"), alt: "수영장에서 자유형 연습을 하는 사람" },
  ],
  아쿠아로빅: [
    { src: px("27368850/pexels-photo-27368850/free-photo-of-exercise-in-the-swimming-pool.jpeg"), alt: "누들을 들고 아쿠아로빅을 하는 사람들" },
    { src: px("37304109/pexels-photo-37304109/free-photo-of-aquatic-exercise-class-in-west-java-pool.jpeg"), alt: "야외 수영장의 아쿠아 운동 수업" },
  ],
  요가: [
    { src: px("8436610/pexels-photo-8436610.jpeg"), alt: "실내 스튜디오에서 요가 자세를 하는 사람들" },
    { src: px("8436711/pexels-photo-8436711.jpeg"), alt: "요가 수업에서 몸을 숙여 스트레칭하는 사람들" },
  ],
  필라테스: [
    { src: px("8769163/pexels-photo-8769163.jpeg"), alt: "리포머 기구에서 함께 필라테스를 하는 사람들" },
    { src: px("5473896/pexels-photo-5473896.jpeg"), alt: "리포머 위에서 필라테스 동작을 하는 사람" },
  ],
  라인댄스: [
    { src: px("12086683/pexels-photo-12086683.jpeg"), alt: "단체 댄스 운동을 하는 어르신들" },
    { src: px("12085513/pexels-photo-12085513.jpeg"), alt: "웃으며 댄스 수업에 참여하는 사람들" },
  ],
  농구: [
    { src: px("8337470/pexels-photo-8337470.jpeg"), alt: "코트에서 농구를 하는 아이들" },
    { src: px("8336936/pexels-photo-8336936.jpeg"), alt: "농구공을 주고받는 아이들" },
  ],
  배드민턴: [
    { src: px("8007093/pexels-photo-8007093.jpeg"), alt: "실내 코트에서 배드민턴을 치는 사람" },
    { src: px("2202685/pexels-photo-2202685.jpeg"), alt: "실내에서 함께 배드민턴을 치는 사람들" },
  ],
  골프: [
    { src: px("1325690/pexels-photo-1325690.jpeg"), alt: "잔디 위에서 함께 골프를 치는 아버지와 딸" },
    { src: px("4398355/pexels-photo-4398355.jpeg"), alt: "깃발이 꽂힌 골프장 그린" },
  ],
};

export const VIDEOS = {
  hero: { src: local("https://assets.mixkit.co/videos/33192/33192-720.mp4"), poster: px("8028682/pexels-photo-8028682.jpeg", 1280) },
  water: { src: local("https://assets.mixkit.co/videos/40109/40109-720.mp4"), poster: px("9030294/pexels-photo-9030294.jpeg", 1280) },
};

export const INTRO_PHOTO = { src: px("4971127/pexels-photo-4971127.jpeg", 1400), alt: "잔디밭에서 함께 스트레칭하는 엄마와 딸" };
