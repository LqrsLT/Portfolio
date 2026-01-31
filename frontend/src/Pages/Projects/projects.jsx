import { useParams } from 'react-router-dom';
import Navbar from '../../Components/Navbar/Navbar'
import Box from '../../Components/ProjectBox/Box'
import './projects.css'

export default function App() {
    const { id } = useParams();

    return <>
        <Navbar/>
        <Box data={boxesData} activeID={id}/>
    </>
}


const boxesData = [
    {
        item:0,
        title: "0Digitect",
        short_description: "Working at digitect Working at digitect Working at digitect  Working at digitect  Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:1,
        title: "1Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:2,
        title: "2Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:3,
        title: "3Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:4,
        title: "4Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:5,
        title: "5Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [{link: "test", adress: "https://test.com"}, {link: "test2", adress: "https://test2.com"}],
        github: [{link: "test", adress: "https://test.com"}]
    },
    {
        item:6,
        title: "6Digitect",
        short_description: "Working at digitect",
        long_description: "Lorem ipsum dolor sit amet consectetur adipisicing elit. Dicta nulla cum ullam, voluptatibus cumque et nobis, quia quis rem accusantium quidem neque ex rerum quam ipsa illum provident fugiat quo?",
        image_path: "",
        alt_image: "test",
        links: [],
        github: [{link: "test", adress: "https://test.com"}]
    },
  
]