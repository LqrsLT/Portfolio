import { useEffect, useRef, useState } from 'react'
import './Box.css'

export default function Boxes({ data, activeID}) {
    const getItemsForSection = (remainder) => 
    data.filter((_, index) => index % 4 === remainder);

    const [sidebar, setSidebar] = useState(null)
    const [activeBox, setActiveBox] = useState(null)

    useEffect(() => {
        if (!sidebar) {
            return
        }

        let element = sidebar.current
        element.style.transform = 'translateX(0%)';

        return () => {
            element.style.transform = 'translateX(100%)';
        };

    }, [sidebar])
    
    useEffect(()=> {
        if (!activeBox) {
            return
        }

        let element = activeBox.current
        element.classList.add('active')

        return () => {
            element.classList.remove('active')
        }

    }, [activeBox])

    return <section className='column-container'>
        <section className="column" id='1'>
            {getItemsForSection(0).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID}/>
            ))}
        </section>
        
        <section className="column" id='2'>
            {getItemsForSection(1).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID}/>
            ))}
        </section>
        
        <section className="column" id='3'>
            {getItemsForSection(2).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID}/>
            ))}
        </section>
        
        <section className="column" id='4'>
            {getItemsForSection(3).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID}/>
            ))}
        </section>
    </section>
}

function Box({data, id, setSidebar, setActiveBox, activeId}) {
    const sidebarRef = useRef(null)
    const boxRef = useRef(null)

    function onMouseClickOpen() {
        setSidebar(sidebarRef)
        setActiveBox(boxRef)
    }

    function onMouseClickClose() {
        setSidebar(null)
        setActiveBox(null)

        let box = boxRef.current
        box.classList.remove('active')
    }

    useEffect(() => {
        if (!activeId) {
            return
        }

        if (id == activeId) {
            setSidebar(sidebarRef)
            setActiveBox(boxRef)
        }
    },[activeId])


    return <>
        <div className="project-box" ref={boxRef} key={id} onMouseDown={onMouseClickOpen}>
            <h1 className="title">{ data.title }</h1>
            <p className="short-description" >{ data.short_description }</p>
            <p className="long-description" >{ data.long_description }</p>
        </div>
        <Sidebar sidebarRef={sidebarRef} data={data} onMouseClick={onMouseClickClose}/>
    </>
}

function Sidebar({sidebarRef, data, onMouseClick}) {

    return <>
        <div className="sidebar" ref={sidebarRef}>
            <button className="close-btn" onClick={onMouseClick}>✕</button>
                <h1>{ data.title }</h1>
                <p className="short"> { data.short_description } </p>
                <img src={ data.image_path } alt={ data.alt_image } />
                <h2>explanation</h2>
                <p>{ data.long_description }</p>
                <div className="links">
                    {
                        data.links.map((link, i) => {
                            return <a href={link} key={i}>{link}</a>
                        })
                    }
                </div>
        </div>
    </>
}