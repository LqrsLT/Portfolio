import { useEffect, useRef, useState } from 'react'
import './Typing.css'

export default function Typing({text, id}){
    const [showCursor, setShowCursor] = useState(true)
    const [typing, setTyping] = useState(true)
    const [displayed, setDisplayed] = useState('')

    useEffect(() => {
        let i = 0;
        
        const interval = setInterval(() => {
            i++;
            setDisplayed(text.slice(0, i));
            if (i >= text.length) {
                clearInterval(interval);
                setTyping(false);
            }
        }, 100);
        
        return () => {
            clearInterval(interval);
        };
    }, [text]);

    useEffect(() => {
        let cursorInterval;

        if (!typing) {
            cursorInterval = setInterval(() => {
                setShowCursor(prev => !prev);
            }, 530);
        } 
        return () => {
            if (cursorInterval) {
                clearInterval(cursorInterval)
            };
        };
    }, [typing]);

    return <div className="typing" id={id}
            style={{
                borderRight: showCursor ? 'solid white' : 'solid transparent',
                marginLeft: '2px',
            }}>
            {displayed}
        </div>
}
