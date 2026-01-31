export default function Contact( { aboutData } ) {
    return <section className="contact">
        <div className="mail">
            <a href={`mailto:${aboutData.contact.email}`}>
                <h2>Neem contact op via</h2>
                <span>&nbsp;</span>
                <h2 id="adres">
                    <wbr />Contact<wbr />@<wbr />LarsTokkie<wbr />.<wbr />com
                </h2>
            </a>
        </div>
    </section>
}