package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.ListWindow;
import com.ziggiz.backend.dto.ReviewRequest;
import com.ziggiz.backend.dto.ReviewResponse;
import com.ziggiz.backend.model.Review;
import com.ziggiz.backend.model.User;
import com.ziggiz.backend.repository.ReviewRepository;
import com.ziggiz.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<ReviewResponse> getDisplayedReviews(ListWindow window) {
        return reviewRepository.findByDisplayedTrueAndIdGreaterThanOrderByIdAsc(window.afterId(), window.queryLimit()).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getLatestDisplayedReviews() {
        return reviewRepository.findTop3ByDisplayedTrueOrderByIdDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getAllReviews(ListWindow window) {
        return reviewRepository.findByIdGreaterThanOrderByIdAsc(window.afterId(), window.queryLimit()).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Retryable(includes = DuplicateKeyException.class, maxRetries = 1, delay = 0)
    @Transactional
    public ReviewResponse createReview(ReviewRequest request) {
        User user = userRepository.findOrCreateGuest(request.getEmail(), request.getName());

        Review review = Review.builder()
                .user(user)
                .authorName(request.getName())
                .quote(request.getQuote())
                .authorRole(request.getRole())
                .rating(5)
                .displayed(false)
                .build();

        Review saved = reviewRepository.save(review);
        return toResponse(saved);
    }

    @Transactional
    public ReviewResponse approveReview(Long id) {
        Review review = reviewRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Review not found"));
        review.setDisplayed(true);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public ReviewResponse rejectReview(Long id) {
        Review review = reviewRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Review not found"));
        review.setDisplayed(false);
        return toResponse(reviewRepository.save(review));
    }

    @Transactional
    public void deleteReview(Long id) {
        reviewRepository.deleteById(id);
    }

    private ReviewResponse toResponse(Review review) {
        User user = review.getUser();
        return ReviewResponse.builder()
                .id(review.getId())
                .quote(review.getQuote())
                .userId(user.getId())
                .authorName(review.getAuthorName() != null ? review.getAuthorName() : user.getFullName())
                .authorRole(review.getAuthorRole())
                .rating(review.getRating())
                .displayed(review.getDisplayed())
                .build();
    }
}
