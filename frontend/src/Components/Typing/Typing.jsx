import { useEffect, useRef, useState } from 'react'
import './Typing.css'

export default function Typing({text, id}){
    const [showCursor, setShowCursor] =  useState(true)
    const [displayed, setDisplayed] =  useState(text)

    useEffect(() => {
        
    })
    

    return <div className="typing" id={id} 
        style={{
                borderRight: showCursor ? 'solid white' : 'solid transparent',
                marginLeft: '2px'
            }}>
        {displayed}
    </div>
}