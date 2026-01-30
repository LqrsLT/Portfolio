import Navbar from '../../Components/Navbar/Navbar'
import Box from '../../Components/ProjectBox/Box'
import './projects.css'

export default function App() {
    return <>
        <Navbar/>
        <Box data={boxesData}/>
    </>
}


const boxesData = [
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
    {
        "title": "Digitect",
        "short_description": "Working at digitect",
        "long_description": "I worked at digitect but i really need this text to be longer",
        "image_path": "Test",
        "links": ["link", "link"],
    },
]